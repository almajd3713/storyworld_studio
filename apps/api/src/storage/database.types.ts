import type { ColumnType, Generated } from 'kysely';

type Timestamp = ColumnType<string, string | undefined, string>;

export interface CatalogDatabase {
  app_migrations: {
    id: string;
    applied_at: Timestamp;
  };
  projects: {
    id: string;
    display_name: string;
    relative_path: string;
    status: 'READY' | 'RECOVERY_REQUIRED';
    created_at: Timestamp;
    updated_at: Timestamp;
    last_opened_at: Timestamp;
  };
  jobs: {
    id: string;
    type: 'EXPORT' | 'IMPORT' | 'INTEGRITY' | 'RESTORE';
    project_id: string | null;
    status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
    progress: number;
    message: string | null;
    result_path: string | null;
    payload_json: string | null;
    created_at: Timestamp;
    updated_at: Timestamp;
  };
  app_settings: {
    key: string;
    value_json: string;
    updated_at: Timestamp;
  };
  operations: {
    id: string;
    kind: string;
    status: string;
    detail_json: string;
    created_at: Timestamp;
    updated_at: Timestamp;
  };
}

export interface ProjectDatabase {
  project_migrations: {
    id: string;
    applied_at: Timestamp;
  };
  project_metadata: {
    singleton: Generated<number>;
    project_id: string;
    display_name: string;
    format_version: string;
    created_at: Timestamp;
    updated_at: Timestamp;
  };
  project_settings: {
    key: string;
    value_json: string;
    updated_at: Timestamp;
  };
  snapshots: {
    id: string;
    label: string;
    relative_path: string;
    checksum: string;
    app_version: string;
    schema_version: string;
    created_at: Timestamp;
  };
  integrity_issues: {
    id: Generated<number>;
    code: string;
    severity: 'warning' | 'error';
    detail: string;
    detected_at: Timestamp;
  };
}
