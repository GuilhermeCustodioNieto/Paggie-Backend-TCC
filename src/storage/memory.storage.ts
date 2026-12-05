import { ObjectStorage } from './storage';

/** Storage em memória: testes e desenvolvimento sem bucket configurado. */
export class MemoryStorage implements ObjectStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }

  delete(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }

  copy(from: string, to: string): Promise<void> {
    const object = this.objects.get(from);
    if (!object)
      return Promise.reject(new Error(`Objeto inexistente: ${from}`));
    this.objects.set(to, { ...object });
    return Promise.resolve();
  }

  clear(): void {
    this.objects.clear();
  }
}
