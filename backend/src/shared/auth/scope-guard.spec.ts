import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { DomainError } from '../domain/domain-error';
import {
  AuthenticatedUser,
  OptionalJwtAuthGuard,
  RolesGuard,
} from './auth-guards';
import {
  assertDepartmentScope,
  assertValidUuid,
  stripSensitiveSalary,
} from './scope-guard';

function makeActor(
  role: Role,
  departmentId: number | null | undefined,
): AuthenticatedUser {
  return {
    id: 1,
    email: `${role.toLowerCase()}@ats.local`,
    fullName: `Test ${role}`,
    role,
    departmentId: departmentId as number | null,
  };
}

function createMockExecutionContext(user?: AuthenticatedUser): ExecutionContext {
  return {
    getHandler: () => (() => undefined),
    getClass: () => class DummyController {},
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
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
          throw new Error('Expected DomainError to be thrown');
        } catch (err) {
          expect(err).toBeInstanceOf(DomainError);
          expect((err as DomainError).code).toBe('RBAC_SCOPE_DENIED');
          expect((err as DomainError).status).toBe(403);
        }
      }
    });

    it('throws 403 RBAC_SCOPE_DENIED when HIRING_MANAGER has undefined departmentId or targetDepartmentId is undefined', () => {
      const hmUndefined = makeActor(Role.HIRING_MANAGER, undefined);
      const hmValid = makeActor(Role.HIRING_MANAGER, 10);

      const pairs: Array<[AuthenticatedUser, number | null | undefined]> = [
        [hmUndefined, undefined],
        [hmUndefined, 10],
        [hmValid, undefined],
      ];

      for (const [actor, target] of pairs) {
        try {
          assertDepartmentScope(actor, target as number | null);
          throw new Error('Expected DomainError to be thrown');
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
        throw new Error('Expected DomainError to be thrown');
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
          throw new Error(`Expected DomainError for ${role}`);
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
          throw new Error(`Expected DomainError for "${bad}"`);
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
        throw new Error('Expected DomainError');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('APP_NOT_FOUND');
        expect((err as DomainError).status).toBe(404);
      }
    });
  });

  describe('stripSensitiveSalary', () => {
    it('preserves salary fields untouched for HR, ADMIN, and HIRING_MANAGER roles', () => {
      const record = {
        id: 1,
        salaryRange: '35-50M',
        offerSalary: '42M',
        requisition: { id: 2, title: 'Backend', salaryRange: '35-50M' },
        job: {
          id: 3,
          title: 'Senior BE',
          salaryRange: '35-50M',
          requisition: { id: 2, salaryRange: '35-50M' },
        },
        applications: [{ id: 10, offerSalary: '45M' }],
      };

      for (const role of [Role.HR, Role.ADMIN, Role.HIRING_MANAGER]) {
        const result = stripSensitiveSalary(role, record);
        expect(result).toBe(record);
        expect(result.salaryRange).toBe('35-50M');
        expect(result.offerSalary).toBe('42M');
        expect(result.job.requisition.salaryRange).toBe('35-50M');
        expect(result.applications[0].offerSalary).toBe('45M');
      }
    });

    it('recursively strips salaryRange and offerSalary across deeply nested objects and arrays for INTERVIEWER without mutating original', () => {
      const scheduledAt = new Date('2026-12-18T09:00:00.000Z');
      const original = {
        id: 1,
        title: 'Interview Payload',
        scheduledAt,
        salaryRange: '35-50M',
        offerSalary: '42M',
        application: {
          id: 10,
          offerSalary: '48M',
          job: {
            id: 3,
            title: 'Senior BE',
            salaryRange: '35-50M',
            requisition: {
              id: 2,
              title: 'BE Req',
              salaryRange: '35-50M',
            },
          },
        },
        applications: [
          {
            id: 11,
            offerSalary: '40M',
            job: {
              id: 4,
              salaryRange: '30-45M',
              requisition: { id: 5, salaryRange: '30-45M' },
            },
          },
        ],
        columns: [
          {
            stageCode: 'INTERVIEW',
            cards: [
              { id: 12, offerSalary: '50M', candidateName: 'Nguyễn A' },
            ],
          },
        ],
      };

      const sanitized = stripSensitiveSalary(Role.INTERVIEWER, original);

      expect(sanitized).not.toBe(original);
      expect('salaryRange' in sanitized).toBe(false);
      expect('offerSalary' in sanitized).toBe(false);
      expect(sanitized.scheduledAt).toBeInstanceOf(Date);
      expect(sanitized.scheduledAt.toISOString()).toBe(scheduledAt.toISOString());

      // Nested application -> job -> requisition
      expect('offerSalary' in sanitized.application).toBe(false);
      expect('salaryRange' in sanitized.application.job).toBe(false);
      expect('salaryRange' in sanitized.application.job.requisition).toBe(false);
      expect(sanitized.application.job.requisition.title).toBe('BE Req');

      // Nested array applications[]
      expect('offerSalary' in sanitized.applications[0]).toBe(false);
      expect('salaryRange' in sanitized.applications[0].job).toBe(false);
      expect('salaryRange' in sanitized.applications[0].job.requisition).toBe(false);

      // Nested kanban columns[].cards[]
      expect('offerSalary' in sanitized.columns[0].cards[0]).toBe(false);
      expect(sanitized.columns[0].cards[0].candidateName).toBe('Nguyễn A');

      // Original remains completely unmutated
      expect(original.salaryRange).toBe('35-50M');
      expect(original.application.offerSalary).toBe('48M');
      expect(original.application.job.requisition.salaryRange).toBe('35-50M');
      expect(original.applications[0].offerSalary).toBe('40M');
      expect(original.columns[0].cards[0].offerSalary).toBe('50M');
    });

    it('handles null, undefined, nested nulls, Date instances, and circular references safely for INTERVIEWER', () => {
      expect(stripSensitiveSalary(Role.INTERVIEWER, null)).toBeNull();
      expect(stripSensitiveSalary(Role.INTERVIEWER, undefined)).toBeUndefined();

      class FakeDecimal {
        constructor(public readonly value: string) {}
      }
      const scoreDecimal = new FakeDecimal('4.05');
      const createdAt = new Date('2026-12-18T00:00:00.000Z');

      const cyclic: Record<string, unknown> = {
        id: 5,
        offerSalary: '40M',
        overallScore: scoreDecimal,
        createdAt,
        requisition: null,
        job: null,
      };
      cyclic.self = cyclic;

      const sanitized = stripSensitiveSalary(Role.INTERVIEWER, cyclic);
      expect('offerSalary' in sanitized).toBe(false);
      expect(sanitized.requisition).toBeNull();
      expect(sanitized.job).toBeNull();
      expect(sanitized.createdAt).toBe(createdAt);
      expect(sanitized.overallScore).toBe(scoreDecimal);
      expect(sanitized.self).toBe(sanitized);
    });
  });
});

describe('auth-guards', () => {
  describe('OptionalJwtAuthGuard', () => {
    const guard = new OptionalJwtAuthGuard();

    it('returns AuthenticatedUser when JWT validation succeeds', () => {
      const candidate = makeActor(Role.CANDIDATE, null);
      const result = guard.handleRequest(null, candidate);
      expect(result).toBe(candidate);
    });

    it('returns undefined without throwing when token is absent', () => {
      expect(guard.handleRequest(null, undefined as unknown as AuthenticatedUser)).toBeUndefined();
      expect(guard.handleRequest(null, null as unknown as AuthenticatedUser)).toBeUndefined();
      expect(guard.handleRequest(null, false as unknown as AuthenticatedUser)).toBeUndefined();
    });

    it('returns undefined without throwing when JWT validation produces an error', () => {
      const result = guard.handleRequest(
        new Error('jwt expired'),
        false as unknown as AuthenticatedUser,
      );
      expect(result).toBeUndefined();
    });
  });

  describe('RolesGuard', () => {
    it('allows access when no @Roles metadata is attached', () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(undefined),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);
      const ctx = createMockExecutionContext(makeActor(Role.CANDIDATE, null));

      expect(guard.canActivate(ctx)).toBe(true);
    });

    it('allows access when user role matches required roles', () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue([Role.ADMIN, Role.HR]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);
      const ctx = createMockExecutionContext(makeActor(Role.HR, 2));

      expect(guard.canActivate(ctx)).toBe(true);
    });

    it('throws 403 RBAC_FORBIDDEN when user role does not match or user is missing', () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue([Role.ADMIN, Role.HR]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      for (const user of [makeActor(Role.INTERVIEWER, 1), undefined]) {
        const ctx = createMockExecutionContext(user);
        try {
          guard.canActivate(ctx);
          throw new Error('Expected DomainError to be thrown');
        } catch (err) {
          expect(err).toBeInstanceOf(DomainError);
          expect((err as DomainError).code).toBe('RBAC_FORBIDDEN');
          expect((err as DomainError).status).toBe(403);
        }
      }
    });
  });
});
