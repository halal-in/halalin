export interface DirectoryCandidate {
    id: number;
    displayName: string;
    summary?: string;
    city?: string;
    education?: string;
    occupation?: string;
    readiness?: string;
    timeline?: string;
}

export type DirectoryFilters = {
    q: string;
    education: string[];
    maritalStatus: string[];
};

export type DirectoryResult =
    | { state: 'setup' }
    | { state: 'unavailable' }
    | {
          state: 'locked';
          process: {
              id: number;
              status: 'pending' | 'awaiting-approval' | 'paused' | 'active';
              stage: number;
          };
      }
    | {
          state: 'available';
          candidates: DirectoryCandidate[];
          filters: DirectoryFilters;
          educationOptions: string[];
          maritalStatusOptions: string[];
          next: string | null;
          isFirstPage: boolean;
      };
