export enum MeasureType {
  Scale = 'Scale',
  Ordinal = 'Ordinal',
  Nominal = 'Nominal'
}

export enum RoleType {
  Input = 'Input',
  Target = 'Target',
  Both = 'Both',
  None = 'None',
  Partition = 'Partition',
  Split = 'Split'
}

export enum AlignType {
  Left = 'Left',
  Right = 'Right',
  Center = 'Center'
}

export enum VariableType {
  Numeric = 'Numeric',
  Comma = 'Comma',
  Dot = 'Dot',
  Scientific = 'Scientific',
  Date = 'Date',
  Dollar = 'Dollar',
  Custom = 'Custom',
  String = 'String'
}

export interface ValueLabel {
  value: string | number;
  label: string;
}

export interface SPSSVariable {
  id: string; // Internal ID for React keys
  name: string;
  type: VariableType;
  width: number;
  decimals: number;
  label: string;
  values: ValueLabel[]; // Array of value-label pairs
  missing: string; // Comma separated values or "None"
  columns: number;
  align: AlignType;
  measure: MeasureType;
  role: RoleType;
}

export enum AppPhase {
  Upload = 'UPLOAD',
  Verification = 'VERIFICATION',
  Execution = 'EXECUTION'
}

export interface DataRow {
  id: string;
  [key: string]: any; // Dynamic keys based on variable names
}