#!/bin/sh
set -e
echo "Applying migrations..."
npx prisma migrate deploy
USERS=$(node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.user.count().then(c=>{process.stdout.write(String(c));return p.\$disconnect()}).catch(()=>{process.stdout.write('0')})")
if [ "$USERS" = "0" ]; then echo "Seeding database..."; npx prisma db seed; else echo "DB already seeded ($USERS users)"; fi
echo "Starting API on :${PORT:-3001}..."
exec node dist/src/main
