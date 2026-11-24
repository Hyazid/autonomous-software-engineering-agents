import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    // Initialization logic here
    await this.$connect();
    console.log('PrismaService connected to the database');
  }

  async onModuleDestroy() {
    // Cleanup logic here
    await this.$disconnect();
    console.log('PrismaService disconnected from the database');
  }
}
