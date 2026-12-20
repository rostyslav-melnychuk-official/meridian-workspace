import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface IssuedCode {
  /** Claims for the ID token this code is exchanged for. */
  claims: Record<string, unknown>;
  /** The PKCE verifier the token request must prove. Checked loosely: present or not. */
  requireVerifier?: boolean;
}

/**
 * A minimal OpenID Connect issuer on 127.0.0.1 for adapter tests: discovery, JWKS and a token
 * endpoint that answers codes registered with `issue()`, with RS256-signed ID tokens.
 */
export class TestOidcIssuer {
  private server!: Server;
  private readonly codes = new Map<string, IssuedCode>();
  private readonly keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  private readonly kid = randomUUID();
  url = '';
  clientId = 'test-client';
  /** Token requests received, for assertions. */
  readonly tokenRequests: URLSearchParams[] = [];

  async start(): Promise<void> {
    this.server = createServer((req, res) => {
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (req.url === '/.well-known/openid-configuration') {
        send(200, {
          issuer: this.url,
          authorization_endpoint: `${this.url}/authorize`,
          token_endpoint: `${this.url}/token`,
          jwks_uri: `${this.url}/jwks`,
          response_types_supported: ['code'],
          subject_types_supported: ['public'],
          id_token_signing_alg_values_supported: ['RS256'],
          // As Google does: the redirect carries `iss` (RFC 9207), and clients must check it.
          authorization_response_iss_parameter_supported: true,
        });
        return;
      }
      if (req.url === '/jwks') {
        const jwk = this.keys.publicKey.export({ format: 'jwk' });
        send(200, { keys: [{ ...jwk, kid: this.kid, alg: 'RS256', use: 'sig' }] });
        return;
      }
      if (req.url === '/token' && req.method === 'POST') {
        let body = '';
        req.on('data', (chunk: Buffer) => (body += chunk.toString()));
        req.on('end', () => {
          const params = new URLSearchParams(body);
          this.tokenRequests.push(params);
          const issued = this.codes.get(params.get('code') ?? '');
          if (!issued || (issued.requireVerifier && !params.get('code_verifier'))) {
            send(400, { error: 'invalid_grant' });
            return;
          }
          send(200, {
            access_token: 'access',
            token_type: 'Bearer',
            expires_in: 3600,
            id_token: this.signIdToken(issued.claims),
          });
        });
        return;
      }
      send(404, { error: 'not_found' });
    });
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.server.close(() => {
        resolve();
      });
    });
  }

  issue(code: string, issued: IssuedCode): void {
    this.codes.set(code, issued);
  }

  private signIdToken(claims: Record<string, unknown>): string {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: 'RS256', typ: 'JWT', kid: this.kid };
    const payload = { iss: this.url, aud: this.clientId, iat: now, exp: now + 300, ...claims };
    const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
    const signingInput = `${encode(header)}.${encode(payload)}`;
    const signature = createSign('RSA-SHA256').update(signingInput).sign(this.keys.privateKey);
    return `${signingInput}.${signature.toString('base64url')}`;
  }
}
