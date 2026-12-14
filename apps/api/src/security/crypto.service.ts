import { Inject, Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AppConfig, CONFIG } from '../config';

/**
 * Keys and cryptographic helpers.
 *  - master key  : encrypts stored secrets (MFA seeds) and derives the backup key
 *  - signing key : Ed25519 key that signs audit checkpoints and backups
 * Keys come from the environment (hosting) or are generated once under data/keys (local run).
 */
@Injectable()
export class CryptoService {
  private readonly master: Buffer;
  private readonly signingKey: crypto.KeyObject;
  readonly publicKey: crypto.KeyObject;
  readonly publicKeyPem: string;
  readonly keyId: string;

  constructor(@Inject(CONFIG) cfg: AppConfig) {
    const keyDir = path.join(cfg.dataDir, 'keys');
    const fromEnv = process.env.BUNYAN_MASTER_KEY;
    if (fromEnv) {
      this.master = Buffer.from(fromEnv, 'hex');
      if (this.master.length !== 32) throw new Error('BUNYAN_MASTER_KEY must be 64 hex characters (32 bytes)');
    } else if (process.env.NODE_ENV === 'production' && process.env.BUNYAN_ALLOW_GENERATED_KEYS !== 'true') {
      // hosting: a key generated on a disk that can be replaced would make stored secrets unreadable after a redeploy
      throw new Error('BUNYAN_MASTER_KEY is required in production (64 hex characters). Set BUNYAN_ALLOW_GENERATED_KEYS=true only when BUNYAN_DATA_DIR is a persistent disk.');
    } else {
      this.master = this.loadOrCreate(path.join(keyDir, 'master.key'), () => crypto.randomBytes(32).toString('hex'), 'hex');
    }

    const pemFile = process.env.BUNYAN_AUDIT_SIGNING_KEY_FILE;
    let pem: string;
    if (process.env.BUNYAN_AUDIT_SIGNING_KEY_B64) {
      pem = Buffer.from(process.env.BUNYAN_AUDIT_SIGNING_KEY_B64, 'base64').toString('utf8');
    } else if (pemFile) {
      pem = fs.readFileSync(pemFile, 'utf8');
    } else {
      const file = path.join(keyDir, 'audit-signing.pem');
      if (!fs.existsSync(file)) {
        fs.mkdirSync(keyDir, { recursive: true });
        const { privateKey } = crypto.generateKeyPairSync('ed25519');
        fs.writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }) as string, { mode: 0o600 });
      }
      pem = fs.readFileSync(file, 'utf8');
    }
    this.signingKey = crypto.createPrivateKey(pem);
    this.publicKey = crypto.createPublicKey(this.signingKey);
    this.publicKeyPem = this.publicKey.export({ type: 'spki', format: 'pem' }) as string;
    this.keyId = this.sha256(this.publicKey.export({ type: 'spki', format: 'der' }) as Buffer).slice(0, 16);
  }

  private loadOrCreate(file: string, make: () => string, enc: 'hex'): Buffer {
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, make(), { mode: 0o600 });
    }
    return Buffer.from(fs.readFileSync(file, 'utf8').trim(), enc);
  }

  private derive(label: string): Buffer {
    return Buffer.from(crypto.hkdfSync('sha256', this.master, Buffer.alloc(0), `bunyan:${label}`, 32));
  }

  sha256(data: string | Buffer): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  randomToken(bytes = 32): string {
    return crypto.randomBytes(bytes).toString('base64url');
  }

  safeEqual(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  }

  /** AES-256-GCM encryption of a short secret. Output: base64(iv | tag | ciphertext). */
  encryptSecret(plain: string): string {
    return this.encryptBytes(Buffer.from(plain, 'utf8'), this.derive('secrets')).toString('base64');
  }

  decryptSecret(blob: string): string {
    return this.decryptBytes(Buffer.from(blob, 'base64'), this.derive('secrets')).toString('utf8');
  }

  /** Key used for backups: BUNYAN_BACKUP_KEY (64 hex chars) when set, else derived from the master key. */
  backupKey(): Buffer {
    const env = process.env.BUNYAN_BACKUP_KEY;
    if (env) {
      const key = Buffer.from(env, 'hex');
      if (key.length !== 32) throw new Error('BUNYAN_BACKUP_KEY must be 64 hex characters (32 bytes)');
      return key;
    }
    return this.derive('backups');
  }

  encryptBytes(plain: Buffer, key: Buffer): Buffer {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), enc]);
  }

  decryptBytes(blob: Buffer, key: Buffer): Buffer {
    const iv = blob.subarray(0, 12);
    const tag = blob.subarray(12, 28);
    const data = blob.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]);
  }

  sign(data: string | Buffer): string {
    return crypto.sign(null, Buffer.from(data), this.signingKey).toString('base64');
  }

  verify(data: string | Buffer, signature: string, publicKeyPem?: string): boolean {
    try {
      const key = publicKeyPem ? crypto.createPublicKey(publicKeyPem) : this.publicKey;
      return crypto.verify(null, Buffer.from(data), key, Buffer.from(signature, 'base64'));
    } catch {
      return false;
    }
  }
}
