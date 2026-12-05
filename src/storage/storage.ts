/** Onde os arquivos ficam. Implementações: S3 (produção/dev) e memória (testes). */
export interface ObjectStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** Cópia no próprio bucket (ex.: aplicar template sem compartilhar imagens). */
  copy(from: string, to: string): Promise<void>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
