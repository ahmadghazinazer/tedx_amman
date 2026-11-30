export interface ProgrammeSession {
  id: string;
  title: string;
  time_range: string;
  duration: string;
  description: string;
}
export interface EditionProgramme {
  edition: number;
  revision: number;
  draft: ProgrammeSession[];
  published: ProgrammeSession[];
  published_at: string | null;
}
