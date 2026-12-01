export interface RepositoryContext {
  projectId: string;
  repositoryPath: string;
  projectName: string;

  packageManager: string | null;
  framework: string | null;
  language: string | null;

  dependencies: string[];
  devDependencies: string[];

  sourceStructure: string[];
  testFiles: string[];

  gitBranch: string | null;
  gitStatus: string | null;
  gitCommit: string | null;
}