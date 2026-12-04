import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../config/env';
import {
  AuthenticatedRequest,
  ClientAuthenticatedRequest,
  requireAdminAuth,
  requireAuth,
  requireClientAuth
} from './auth';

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

  it('impede que token de cliente acesse rotas de profissional e vice-versa', () => {
    const clientToken = jwt.sign(
      { contaClienteId: 'cli-1', whatsapp: '5591999998888', role: 'client' },
      env.JWT_SECRET
    );
    const proToken = jwt.sign({ profissionalId: 'pro-1', role: 'pro' }, env.JWT_SECRET);

    const reqPro = { headers: { authorization: `Bearer ${clientToken}` } } as AuthenticatedRequest;
    const resPro = createMockRes();
    const nextPro = vi.fn();
    requireAuth(reqPro, resPro, nextPro);
    expect(resPro.status).toHaveBeenCalledWith(401);
    expect(nextPro).not.toHaveBeenCalled();

    const reqCli = { headers: { authorization: `Bearer ${proToken}` } } as ClientAuthenticatedRequest;
    const resCli = createMockRes();
    const nextCli = vi.fn();
    requireClientAuth(reqCli, resCli, nextCli);
    expect(resCli.status).toHaveBeenCalledWith(401);
    expect(nextCli).not.toHaveBeenCalled();

    const adminToken = jwt.sign({ role: 'admin' }, env.JWT_SECRET);
    const reqAdminFail = { headers: { authorization: `Bearer ${proToken}` } } as AuthenticatedRequest;
    const resAdminFail = createMockRes();
    const nextAdminFail = vi.fn();
    requireAdminAuth(reqAdminFail, resAdminFail, nextAdminFail);
    expect(resAdminFail.status).toHaveBeenCalledWith(401);
    expect(nextAdminFail).not.toHaveBeenCalled();

    const reqAdminOk = { headers: { authorization: `Bearer ${adminToken}` } } as AuthenticatedRequest;
    const nextAdminOk = vi.fn();
    requireAdminAuth(reqAdminOk, createMockRes(), nextAdminOk);
    expect(nextAdminOk).toHaveBeenCalledOnce();
  });
});
