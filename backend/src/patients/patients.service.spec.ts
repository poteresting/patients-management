import { NotFoundException } from '@nestjs/common';
import { PatientsService } from './patients.service';
import { QueryPatientsDto } from './dto/query-patients.dto';

describe('PatientsService', () => {
  const prisma = {
    patient: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  } as any;
  const service = new PatientsService(prisma);
  beforeEach(() => jest.clearAllMocks());

  it('findMany builds search OR, paginates, sorts, and returns total', async () => {
    prisma.patient.findMany.mockResolvedValue([{ id: '1' }]);
    prisma.patient.count.mockResolvedValue(42);
    const q: QueryPatientsDto = {
      page: 2,
      limit: 10,
      search: 'smi',
      sortBy: 'lastName',
      sortDir: 'desc',
    };

    const res = await service.findMany(q);

    expect(res).toEqual({ data: [{ id: '1' }], page: 2, limit: 10, total: 42 });
    const args = prisma.patient.findMany.mock.calls[0][0];
    expect(args.skip).toBe(10);
    expect(args.take).toBe(10);
    expect(args.orderBy).toEqual({ lastName: 'desc' });
    expect(JSON.stringify(args.where)).toContain('smi');
    expect(prisma.patient.count.mock.calls[0][0].where).toEqual(args.where);
  });

  it('findOne throws NotFound when missing', async () => {
    prisma.patient.findUnique.mockResolvedValue(null);
    await expect(service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('update throws NotFound when missing', async () => {
    prisma.patient.findUnique.mockResolvedValue(null);
    await expect(
      service.update('x', { firstName: 'A' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('remove throws NotFound when missing', async () => {
    prisma.patient.findUnique.mockResolvedValue(null);
    await expect(service.remove('x')).rejects.toBeInstanceOf(NotFoundException);
  });
});
