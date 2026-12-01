
import { Injectable } from '@nestjs/common';
import {
  existsSync,
  statSync,
} from 'node:fs';
import {
  isAbsolute,
  relative,
  resolve,sep
} from 'node:path';

import type { RepositoryContext } from
  '../repository-inspection/interfaces/repository-context.interface';

import type { ImplementationPlanData } from './planning.schema';

interface RequirementInput {
  code: string;
  acceptanceCriteria: string[];
}

@Injectable()
export class PlanValidationService {
  validate(
    requirements: RequirementInput[],
    repository: RepositoryContext,
    plan: ImplementationPlanData,
  ) {
    const errors: string[] = [];

    const requirementMap = new Map(
      requirements.map(requirement => [
        requirement.code,
        requirement,
      ]),
    );

    const referencedRequirements = new Set<string>();
    const coveredCriteria = new Set<string>();

    const root = resolve(repository.repositoryPath);

    const isSafeRelativePath = (file: string): boolean => {
      if (!file || file.includes('\0') || isAbsolute(file)) {
        return false;
      }

      const target = resolve(root, file);
      const relativePath = relative(root, target);

      return (
        relativePath !== '' &&
        relativePath !== '..' &&
        !relativePath.startsWith(`..${sep}`)
      );
    };

    const validateExistingFile = (file: string) => {
      if (!isSafeRelativePath(file)) {
        errors.push(`Unsafe or invalid file path: ${file}`);
        return;
      }

      const target = resolve(root, file);

      if (!existsSync(target)) {
        errors.push(`Existing file does not exist: ${file}`);
        return;
      }

      if (!statSync(target).isFile()) {
        errors.push(`Affected path is not a file: ${file}`);
      }
    };

    const validateNewFile = (file: string) => {
      if (!isSafeRelativePath(file)) {
        errors.push(`Unsafe or invalid new file path: ${file}`);
        return;
      }

      const target = resolve(root, file);

      if (existsSync(target)) {
        errors.push(`Proposed new file already exists: ${file}`);
      }
    };

    for (const step of plan.steps) {
      // Requirement references
      for (const code of step.requirementCodes) {
        if (!requirementMap.has(code)) {
          errors.push(
            `Step ${step.sequence} references unknown requirement ${code}`,
          );
        } else {
          referencedRequirements.add(code);
        }
      }

      // Acceptance criteria coverage
      for (const coverage of step.acceptanceCriteriaCoverage) {
        const requirement = requirementMap.get(
          coverage.requirementCode,
        );

        if (!requirement) {
          errors.push(
            `Step ${step.sequence} references unknown requirement ${coverage.requirementCode}`,
          );
          continue;
        }

        if (
          !step.requirementCodes.includes(
            coverage.requirementCode,
          )
        ) {
          errors.push(
            `Step ${step.sequence} covers a criterion without referencing its requirement`,
          );
        }

        if (
          coverage.criterionIndex >=
          requirement.acceptanceCriteria.length
        ) {
          errors.push(
            `Invalid criterion index ${coverage.criterionIndex} for ${coverage.requirementCode}`,
          );
          continue;
        }

        coveredCriteria.add(
          `${coverage.requirementCode}:${coverage.criterionIndex}`,
        );
      }

      // File validation
      for (const file of step.affectedFiles) {
        validateExistingFile(file);
      }

      for (const file of step.newFiles) {
        validateNewFile(file);
      }
    }

    // Every requirement must be referenced.
    for (const requirement of requirements) {
      if (!referencedRequirements.has(requirement.code)) {
        errors.push(
          `Requirement ${requirement.code} is not covered by any step`,
        );
      }

      // Every acceptance criterion must be covered.
      requirement.acceptanceCriteria.forEach((_, index) => {
        const key = `${requirement.code}:${index}`;

        if (!coveredCriteria.has(key)) {
          errors.push(
            `Acceptance criterion ${key} is not covered`,
          );
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      checkedAt: new Date().toISOString(),
      statistics: {
        requirements: requirements.length,
        coveredRequirements: referencedRequirements.size,
        acceptanceCriteria: requirements.reduce(
          (total, requirement) =>
            total + requirement.acceptanceCriteria.length,
          0,
        ),
        coveredAcceptanceCriteria: coveredCriteria.size,
      },
    };
  }
}
