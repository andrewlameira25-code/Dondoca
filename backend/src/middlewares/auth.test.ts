import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../config/env';
import { AuthenticatedRequest, requireAuth } from './auth';

function createMockRes() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response;
}

describe('middlewares/auth (Isolamento Multi-Inquilino RNF06)', () => {
  it('bloqueia acesso sem Bearer token (401)', () => {
    const req = { headers: {} } as AuthenticatedRequest;
    const res = createMockRes();
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('bloqueia token adulterado/inválido (401)', () => {
    const req = { headers: { authorization: 'Bearer token-invalido' } } as AuthenticatedRequest;
    const res = createMockRes();
    const next = vi.fn();

    requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('injeta exclusivamente o tenantId do token assinado', () => {
    const tokenA = jwt.sign({ profissionalId: 'tenant-A', role: 'pro' }, env.JWT_SECRET);
    const tokenB = jwt.sign({ profissionalId: 'tenant-B', role: 'pro' }, env.JWT_SECRET);

    const reqA = { headers: { authorization: `Bearer ${tokenA}` } } as AuthenticatedRequest;
    const reqB = { headers: { authorization: `Bearer ${tokenB}` } } as AuthenticatedRequest;
    const nextA = vi.fn();
    const nextB = vi.fn();

    requireAuth(reqA, createMockRes(), nextA);
    requireAuth(reqB, createMockRes(), nextB);

    expect(nextA).toHaveBeenCalledOnce();
    expect(nextB).toHaveBeenCalledOnce();
    expect(reqA.tenantId).toBe('tenant-A');
    expect(reqB.tenantId).toBe('tenant-B');
    expect(reqA.tenantId).not.toBe(reqB.tenantId);
  });
});
