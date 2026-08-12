export type Environment = Readonly<Record<string, string | undefined>>

export interface Io {
  stdout(value: string): void
  stderr(value: string): void
}