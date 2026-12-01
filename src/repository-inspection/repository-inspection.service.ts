
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { RepositoryContext } from './interfaces/repository-context.interface';

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

@Injectable()
export class RepositoryInspectionService {
  constructor(private readonly prisma: PrismaService) {}

  async inspect(projectId: string): Promise<RepositoryContext> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const repositoryPath = await fs.realpath(project.repositoryPath);

    const stat = await fs.stat(repositoryPath);

    if (!stat.isDirectory() || repositoryPath === path.parse(repositoryPath).root) {
      throw new BadRequestException('Invalid repository directory');
    }

    const packageJsonPath = path.join(repositoryPath, 'package.json');

    let packageJson: any = null;

    try {
      const content = await fs.readFile(packageJsonPath, 'utf-8');
      packageJson = JSON.parse(content);
    } catch {
      // Repository may not be a Node.js project.
    }

    const sourceStructure = await this.getSourceStructure(repositoryPath);

    const testFiles = sourceStructure.filter((file) =>
      /\.(spec|test)\.(ts|js|tsx|jsx)$/.test(file),
    );

    const git = await this.getGitInformation(repositoryPath);

    const dependencies = Object.keys(packageJson?.dependencies ?? {});
    const devDependencies = Object.keys(packageJson?.devDependencies ?? {});

    return {
      projectId,
      projectName: project.name,
      repositoryPath,

      packageManager: this.detectPackageManager(repositoryPath),
      framework: this.detectFramework(dependencies),
      language: this.detectLanguage(repositoryPath),

      dependencies,
      devDependencies,

      sourceStructure,
      testFiles,

      ...git,
    };
  }

  private async getSourceStructure(
    root: string,
    maxFiles = 500,
  ): Promise<string[]> {
    const ignored = new Set([
      'node_modules',
      '.git',
      'dist',
      'build',
      'coverage',
      '.next',
      '.venv',
      'venv',
      '__pycache__',
    ]);

    const files: string[] = [];

    const walk = async (directory: string): Promise<void> => {
      if (files.length >= maxFiles) return;

      const entries = await fs.readdir(directory, {
        withFileTypes: true,
      });

      for (const entry of entries) {
        if (files.length >= maxFiles) break;
        if (ignored.has(entry.name)) continue;

        const absolutePath = path.join(directory, entry.name);

        if (entry.isSymbolicLink()) continue;

        if (entry.isDirectory()) {
          await walk(absolutePath);
        } else if (entry.isFile()) {
          files.push(path.relative(root, absolutePath));
        }
      }
    };

    await walk(root);

    return files.sort();
  }

  private async getGitInformation(root: string) {
    try {
      const execute = async (args: string[]) => {
        const { stdout } = await execFileAsync('git', args, {
          cwd: root,
          timeout: 5000,
          maxBuffer: 1024 * 1024,
        });

        return stdout.trim();
      };

      const [gitBranch, gitStatus, gitCommit] = await Promise.all([
        execute(['branch', '--show-current']),
        execute(['status', '--short']),
        execute(['rev-parse', '--short', 'HEAD']),
      ]);

      return { gitBranch, gitStatus, gitCommit };
    } catch {
      return {
        gitBranch: null,
        gitStatus: null,
        gitCommit: null,
      };
    }
  }

  private detectPackageManager(root: string): string | null {
    if (this.existsSync(path.join(root, 'pnpm-lock.yaml'))) return 'pnpm';
    if (this.existsSync(path.join(root, 'yarn.lock'))) return 'yarn';
    if (this.existsSync(path.join(root, 'package-lock.json'))) return 'npm';
    if (this.existsSync(path.join(root, 'bun.lockb'))) return 'bun';

    return null;
  }

  private existsSync(filePath: string): boolean {
    try {
      require('node:fs').accessSync(filePath);
      return true;
    } catch {
      return false;
    }
  }

  private detectFramework(dependencies: string[]): string | null {
    if (dependencies.includes('@nestjs/core')) return 'NestJS';
    if (dependencies.includes('next')) return 'Next.js';
    if (dependencies.includes('react')) return 'React';
    if (dependencies.includes('express')) return 'Express';
    if (dependencies.includes('django')) return 'Django';

    return null;
  }

  private detectLanguage(root: string): string | null {
    if (this.existsSync(path.join(root, 'tsconfig.json'))) return 'TypeScript';
    if (this.existsSync(path.join(root, 'package.json'))) return 'JavaScript';
    if (this.existsSync(path.join(root, 'requirements.txt'))) return 'Python';
    if (this.existsSync(path.join(root, 'pom.xml'))) return 'Java';

    return null;
  }
}
