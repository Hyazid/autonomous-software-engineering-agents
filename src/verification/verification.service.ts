
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TaskLogsService } from '../task-logs/task-logs.service';
import { spawn } from 'child_process';
import { realpath, stat } from 'fs/promises';

export interface CheckResult {
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  passed: boolean;
  durationMs: number;
}

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  private readonly timeoutMs = 120_000;
  private readonly outputLimit = 100_000;
  private readonly dockerImage = 'node:24-bookworm';

  constructor(
    private readonly prisma: PrismaService,
    private readonly taskLogs: TaskLogsService,
  ) {}

  async verifyTask(taskId: string) {
    const task = await this.prisma.agentTask.findUnique({
      where: { id: taskId },
      include: {
        feature: {
          include: {
            project: true,
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const projectPath = await realpath(
      task.feature.project.repositoryPath,
    );

    const projectStats = await stat(projectPath);

    if (!projectStats.isDirectory() || projectPath === '/') {
      throw new BadRequestException('Invalid repository directory');
    }

    await this.taskLogs.create(
      taskId,
      'VERIFICATION_STARTED',
      'Automated verification started',
    );

    // These commands are fixed by the application.
    // Never accept executable commands from the LLM.
    const checks = [
      {
          executable: 'npm',
  args: [
    'test',
    '--',
    '--runInBand',
    '--cacheDirectory=/tmp/jest-cache',
  ],
  command: 'npm test -- --runInBand --cacheDirectory=/tmp/jest-cache',
      },
      {
        executable: './node_modules/.bin/tsc',
        args: [
    '--noEmit',
    '--tsBuildInfoFile',
    '/tmp/tsconfig.tsbuildinfo',
  ],
        command:  './node_modules/.bin/tsc --noEmit --tsBuildInfoFile /tmp/tsconfig.tsbuildinfo'
      },
    ];

    const results: CheckResult[] = [];

    for (const check of checks) {
      this.logger.log(`Running verification: ${check.command}`);

      const result = await this.runDockerCheck(
        projectPath,
        check.executable,
        check.args,
        check.command,
      );

      results.push(result);

      await this.prisma.verificationRun.create({
        data: {
          taskId,
          command: result.command,
          exitCode: result.exitCode,
          stdout: result.stdout,
          stderr: result.stderr,
          passed: result.passed,
          durationMs: result.durationMs,
        },
      });

      await this.taskLogs.create(
        taskId,
        result.passed ? 'CHECK_PASSED' : 'CHECK_FAILED',
        `${result.command}: ${
          result.passed ? 'passed' : 'failed'
        }`,
        {
          exitCode: result.exitCode,
          durationMs: result.durationMs,
        },
      );
    }

    const passed = results.every((result) => result.passed);

    await this.taskLogs.create(
      taskId,
      passed ? 'VERIFICATION_PASSED' : 'VERIFICATION_FAILED',
      passed
        ? 'All verification checks passed'
        : 'One or more verification checks failed',
    );

    return {
      taskId,
      passed,
      checks: results,
    };
  }

  private runDockerCheck(
    projectPath: string,
    executable: string,
    commandArgs: string[],
    commandLabel: string,
  ): Promise<CheckResult> {
    return new Promise((resolve) => {
      const startedAt = Date.now();

      let stdout = '';
      let stderr = '';
      let settled = false;
      let timedOut = false;

      const args = [
        'run',
        '--rm',
        '--network',
        'none',
        '--memory=1g',
        '--cpus=1',
        '--pids-limit=128',
        '--cap-drop=ALL',
        '--security-opt=no-new-privileges',
        '--read-only',
        '--tmpfs',
        '/tmp:rw,nosuid,nodev,size=256m',
        '--user',
        '1000:1000',
        '-e',
        'HOME=/tmp',
        '-e',
        'npm_config_cache=/tmp/npm-cache',
        '-e',
        'JEST_CACHE_DIRECTORY=/tmp/jest-cache',
        '-v',
        `${projectPath}:/workspace:ro`,
        '-w',
        '/workspace',
        this.dockerImage,
        executable,
        ...commandArgs,
      ];

      const child = spawn('docker', args, {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      const appendOutput = (
        current: string,
        chunk: Buffer,
      ): string => {
        const remaining = this.outputLimit - current.length;

        if (remaining <= 0) return current;

        return current + chunk.toString().slice(0, remaining);
      };

      const finish = (exitCode: number | null) => {
        if (settled) return;
        settled = true;

        clearTimeout(timeout);

        const passed = !timedOut && exitCode === 0;

        resolve({
          command: commandLabel,
          exitCode,
          stdout,
          stderr: timedOut
            ? `${stderr}\nVerification timed out`
            : stderr,
          passed,
          durationMs: Date.now() - startedAt,
        });
      };

      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, this.timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        stdout = appendOutput(stdout, chunk);
      });

      child.stderr.on('data', (chunk: Buffer) => {
        stderr = appendOutput(stderr, chunk);
      });

      child.on('error', (error) => {
        stderr += `\nDocker execution error: ${error.message}`;
        finish(null);
      });

      child.on('close', (code) => {
        finish(code);
      });
    });
  }
}
