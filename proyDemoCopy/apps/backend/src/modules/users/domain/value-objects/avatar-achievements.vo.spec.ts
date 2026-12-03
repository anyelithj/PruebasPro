// [Spec avatar-achievements · 2026-11-25]: cada accesorio se desbloquea solo con su logro real (BD)
import { avatarUnlocks, isUnlocked, type AvatarStats } from './avatar-achievements.vo';

const base: AvatarStats = { certificates: 0, topCertificateLevel: null, readingsFinished: 0, listeningB1: false };

describe('avatar-achievements', () => {
  it('sin logros solo «none»', () => {
    expect(avatarUnlocks(base).filter((u) => u.unlocked).map((u) => u.accessory)).toEqual(['none']);
  });
  it('certificado → gorra · 10 lecturas → gafas · Listening B1 → audífonos · C1 → VR', () => {
    const s: AvatarStats = { certificates: 1, topCertificateLevel: 'C1', readingsFinished: 10, listeningB1: true };
    expect(avatarUnlocks(s).every((u) => u.unlocked)).toBe(true);
    expect(isUnlocked('glasses', { ...base, readingsFinished: 9 })).toBe(false);
    expect(isUnlocked('vr', { ...base, certificates: 1, topCertificateLevel: 'B2' })).toBe(false);
    expect(isUnlocked('hat', s)).toBe(false);
  });
});
