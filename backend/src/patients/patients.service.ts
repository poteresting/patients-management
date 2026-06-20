import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { QueryPatientsDto } from './dto/query-patients.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(q: QueryPatientsDto) {
    const where: Prisma.PatientWhereInput = q.search
      ? {
          OR: [
            { firstName: { contains: q.search, mode: 'insensitive' } },
            { lastName: { contains: q.search, mode: 'insensitive' } },
            { email: { contains: q.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        orderBy: { [q.sortBy]: q.sortDir },
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.patient.count({ where }),
    ]);

    return { data, page: q.page, limit: q.limit, total };
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({ where: { id } });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async create(dto: CreatePatientDto) {
    return this.prisma.patient.create({
      data: { ...dto, dob: new Date(dto.dob) },
    });
  }

  async update(id: string, dto: UpdatePatientDto) {
    await this.findOne(id);
    const { dob, ...rest } = dto;
    return this.prisma.patient.update({
      where: { id },
      data: { ...rest, ...(dob !== undefined ? { dob: new Date(dob) } : {}) },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.patient.delete({ where: { id } });
    return { ok: true as const };
  }
}
