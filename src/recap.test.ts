import { describe, expect, it } from 'vitest';
import { shortEmbed, shortId } from './recap';

describe('recap shorts', () => {
  const list = { '52': 'DULBmMIejO8', '53': 'not an id', '54': 42 };
  it("finds a Daily's Short", () => expect(shortId(list, 52)).toBe('DULBmMIejO8'));
  it('ignores anything that is not a video id', () => {
    expect(shortId(list, 53)).toBeNull();
    expect(shortId(list, 54)).toBeNull();
    expect(shortId(list, 99)).toBeNull();
    expect(shortId(null, 52)).toBeNull();
  });
  it('embeds it from the privacy-enhanced domain', () => expect(shortEmbed('DULBmMIejO8')).toBe('https://www.youtube-nocookie.com/embed/DULBmMIejO8?autoplay=1&playsinline=1&rel=0'));
});
