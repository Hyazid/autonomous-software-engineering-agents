import { Injectable, NotFoundException} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { domainToASCII } from 'url';
@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}
  async create(dto: CreateProjectDto) {
    return this.prisma.project.create({
      data:{
        name:dto.name,
        description:dto.description,
        repositoryUrl:dto.repositoryUrl,
        repositoryPath:dto.repositoryPath,
      },
    });
  }
  async findAll() {
    return this.prisma.project.findMany({orderBy:{createdAt:'desc'}});
  }
  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return project;
  }
}
