import { describe, it, expect } from 'vitest';
import express from 'express';
import adminRoutes from '../../routes/adminRoutes.js';
import authRoutes from '../../routes/authRoutes.js';

describe('TEST API ROUTES PREFIXES', () => {
  it('Admin reminder routes should match expected paths', () => {
    // We check if the router has the registered paths
    const adminPaths = adminRoutes.stack.filter(r => r.route).map(r => r.route.path);
    
    expect(adminPaths).toContain('/reminders/channels/status');
    expect(adminPaths).toContain('/reminders/test-send');
    expect(adminPaths).toContain('/reminders/log');
    expect(adminPaths).toContain('/reminders/log/:id/retry');
  });

  it('Auth routes should match expected paths', () => {
    const authPaths = authRoutes.stack.filter(r => r.route).map(r => r.route.path);
    
    expect(authPaths).toContain('/me');
    expect(authPaths).toContain('/login');
  });
});
