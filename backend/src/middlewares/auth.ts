import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthPayload {
  profissionalId: string;
  role: 'pro' | 'admin';
}

export interface AuthenticatedRequest extends Request {
  tenantId?: string;
  userRole?: 'pro' | 'admin';
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Token de autenticação não fornecido.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    req.tenantId = decoded.profissionalId;
    req.userRole = decoded.role;
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão inválida ou expirada.' });
  }
}
