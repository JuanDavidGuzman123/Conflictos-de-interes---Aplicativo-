import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SincronizacionService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(take = 20) {
    return this.prisma.sincronizacion.findMany({
      take,
      orderBy: { inicio: 'desc' },
      include: { errores: { take: 20 } },
    });
  }

  async findOne(id: string) {
    return this.prisma.sincronizacion.findUnique({
      where: { id },
      include: { errores: true, revisiones: { take: 50 } },
    });
  }

  async ultima() {
    return this.prisma.sincronizacion.findFirst({ orderBy: { inicio: 'desc' } });
  }
}
