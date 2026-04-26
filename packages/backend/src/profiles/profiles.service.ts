import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.learnerProfile.findMany({
      orderBy: { type: 'asc' },
    });
  }

  async findByType(type: string) {
    return this.prisma.learnerProfile.findUnique({
      where: { type: type as any },
    });
  }
}
