import { Role } from '@prisma/client';
import { DomainError } from '../domain/domain-error';
import { AuthenticatedUser } from './auth-guards';
import {
  assertDepartmentScope,
  assertValidUuid,
  stripSensitiveSalary,
} from './scope-guard';

function makeActor(role: Role, departmentId: number | null): AuthenticatedUser {
  return {
    id: 1,
    email: `${role.toLowerCase()}@ats.local`,
    fullName: `Test ${role}`,
    role,
    departmentId,
  };
}

describe('scope-guard', () => {
  describe('assertDepartmentScope', () => {
    it('allows ADMIN across any department including null', () => {
      const admin = makeActor(Role.ADMIN, 1);
      expect(() => assertDepartmentScope(admin, 2)).not.toThrow();
      expect(() => assertDepartmentScope(admin, null)).not.toThrow();
    });

    it('allows HR across any department including null', () => {
      const hr = makeActor(Role.HR, 2);
      expect(() => assertDepartmentScope(hr, 1)).not.toThrow();
      expect(() => assertDepartmentScope(hr, null)).not.toThrow();
    });

    it('allows HIRING_MANAGER when actor.departmentId matches targetDepartmentId', () => {
      const hm = makeActor(Role.HIRING_MANAGER, 10);
      expect(() => assertDepartmentScope(hm, 10)).not.toThrow();
    });

    it('throws 403 RBAC_SCOPE_DENIED for HIRING_MANAGER accessing another department', () => {
      const hm = makeActor(Role.HIRING_MANAGER, 10);
      expect(() => assertDepartmentScope(hm, 20)).toThrow(DomainError);
      try {
        assertDepartmentScope(hm, 20);
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('RBAC_SCOPE_DENIED');
        expect((err as DomainError).status).toBe(403);
      }
    });

    it('throws 403 RBAC_SCOPE_DENIED when HIRING_MANAGER has departmentId === null', () => {
      const hmNull = makeActor(Role.HIRING_MANAGER, null);
      for (const target of [10, null]) {
        try {
          assertDepartmentScope(hmNull, target);
          fail('Expected DomainError to be thrown');
        } catch (err) {
          expect(err).toBeInstanceOf(DomainError);
          expect((err as DomainError).code).toBe('RBAC_SCOPE_DENIED');
          expect((err as DomainError).status).toBe(403);
        }
      }
    });

    it('throws 403 RBAC_SCOPE_DENIED when HIRING_MANAGER accesses null targetDepartmentId', () => {
      const hm = makeActor(Role.HIRING_MANAGER, 10);
      try {
        assertDepartmentScope(hm, null);
        fail('Expected DomainError to be thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('RBAC_SCOPE_DENIED');
        expect((err as DomainError).status).toBe(403);
      }
    });

    it('throws 403 RBAC_FORBIDDEN for INTERVIEWER and CANDIDATE roles', () => {
      for (const role of [Role.INTERVIEWER, Role.CANDIDATE]) {
        const actor = makeActor(role, 10);
        try {
          assertDepartmentScope(actor, 10);
          fail(`Expected DomainError for ${role}`);
        } catch (err) {
          expect(err).toBeInstanceOf(DomainError);
          expect((err as DomainError).code).toBe('RBAC_FORBIDDEN');
          expect((err as DomainError).status).toBe(403);
        }
      }
    });
  });

  describe('assertValidUuid', () => {
    it('accepts valid RFC 4122 UUIDs (v1-v5, case-insensitive)', () => {
      expect(() =>
        assertValidUuid('550e8400-e29b-41d4-a716-446655440000'),
      ).not.toThrow();
      expect(() =>
        assertValidUuid('550E8400-E29B-41D4-A716-446655440000'),
      ).not.toThrow();
    });

    it('throws 404 TRACK_NOT_FOUND for invalid UUID strings', () => {
      for (const bad of [
        'not-a-uuid',
        '',
        '12345',
        '550e8400-e29b-61d4-a716-446655440000', // invalid version 6
        '550e8400-e29b-41d4-c716-446655440000', // invalid variant c
      ]) {
        try {
          assertValidUuid(bad);
          fail(`Expected DomainError for "${bad}"`);
        } catch (err) {
          expect(err).toBeInstanceOf(DomainError);
          expect((err as DomainError).code).toBe('TRACK_NOT_FOUND');
          expect((err as DomainError).status).toBe(404);
        }
      }
    });

    it('supports custom errorCode while preserving 404 status', () => {
      try {
        assertValidUuid('not-a-uuid', 'APP_NOT_FOUND');
        fail('Expected DomainError');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('APP_NOT_FOUND');
        expect((err as DomainError).status).toBe(404);
      }
    });
  });

  describe('stripSensitiveSalary', () => {
    it('preserves salary fields untouched for non-INTERVIEWER roles (e.g. HR)', () => {
      const record = {
        id: 1,
        salaryRange: '35-50M',
        offerSalary: '42M',
        requisition: { id: 2, title: 'Backend', salaryRange: '35-50M' },
        job: { id: 3, title: 'Senior BE', salaryRange: '35-50M' },
      };

      const result = stripSensitiveSalary(Role.HR, record);
      expect(result).toBe(record);
      expect(result.salaryRange).toBe('35-50M');
      expect(result.offerSalary).toBe('42M');
      expect(result.requisition.salaryRange).toBe('35-50M');
      expect(result.job.salaryRange).toBe('35-50M');
    });

    it('strips salaryRange and offerSalary at top-level and inside nested requisition/job for INTERVIEWER without mutating original', () => {
      const original = {
        id: 1,
        title: 'Application',
        salaryRange: '35-50M',
        offerSalary: '42M',
        requisition: { id: 2, title: 'Req', salaryRange: '35-50M' },
        job: { id: 3, title: 'Job', salaryRange: '35-50M' },
      };

      const sanitized = stripSensitiveSalary(Role.INTERVIEWER, original);

      expect(sanitized).not.toBe(original);
      expect('salaryRange' in sanitized).toBe(false);
      expect('offerSalary' in sanitized).toBe(false);
      expect(sanitized.id).toBe(1);
      expect(sanitized.title).toBe('Application');
      expect('salaryRange' in sanitized.requisition).toBe(false);
      expect(sanitized.requisition.title).toBe('Req');
      expect('salaryRange' in sanitized.job).toBe(false);
      expect(sanitized.job.title).toBe('Job');

      // Original remains unmutated
      expect(original.salaryRange).toBe('35-50M');
      expect(original.offerSalary).toBe('42M');
      expect(original.requisition.salaryRange).toBe('35-50M');
      expect(original.job.salaryRange).toBe('35-50M');
    });

    it('handles null requisition and null job safely for INTERVIEWER', () => {
      const record = {
        id: 5,
        offerSalary: '40M',
        requisition: null as Record<string, unknown> | null,
        job: null as Record<string, unknown> | null,
      };

      const sanitized = stripSensitiveSalary(Role.INTERVIEWER, record);
      expect('offerSalary' in sanitized).toBe(false);
      expect(sanitized.requisition).toBeNull();
      expect(sanitized.job).toBeNull();
    });
  });
});
