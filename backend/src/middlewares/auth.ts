import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthPayload {
  profissionalId: string;
  role: 'pro' | 'admin';
}

export interface ClientAuthPayload {
  contaClienteId: string;
  whatsapp: string;
  role: 'client';
}

export interface AuthenticatedRequest extends Request {
  tenantId?: string;
  userRole?: 'pro' | 'admin';
}

export interface ClientAuthenticatedRequest extends Request {
  contaClienteId?: string;
  clientWhatsapp?: string;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Token de autenticação não fornecido.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as Partial<AuthPayload>;
    if (!decoded.profissionalId || (decoded.role !== 'pro' && decoded.role !== 'admin')) {
      res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão inválida para o painel.' });
      return;
    }
    req.tenantId = decoded.profissionalId;
    req.userRole = decoded.role;
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão inválida ou expirada.' });
  }
}

export function requireClientAuth(
  req: ClientAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Faça login com seu telefone e senha de 4 dígitos.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as Partial<ClientAuthPayload>;
    if (!decoded.contaClienteId || !decoded.whatsapp || decoded.role !== 'client') {
      res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão de cliente inválida.' });
      return;
    }
    req.contaClienteId = decoded.contaClienteId;
    req.clientWhatsapp = decoded.whatsapp;
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão expirada. Entre novamente.' });
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Acesso administrativo restrito.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as { role?: string };
    if (decoded.role !== 'admin') {
      res.status(401).json({ error: 'FORBIDDEN', message: 'Permissão administrativa necessária.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão administrativa expirada.' });
  }
}
