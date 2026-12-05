import { describe, expect, it } from 'vitest';
import { shortEmbed, shortId, shortUrl } from './recap';

describe('recap shorts', () => {
  it("finds a Daily's Short", () => expect(shortId([{ video_id: 'DULBmMIejO8' }])).toBe('DULBmMIejO8'));
  it('ignores anything that is not a video id', () => {
    expect(shortId([{ video_id: 'not an id' }])).toBeNull();
    expect(shortId([{ video_id: 42 }])).toBeNull();
    expect(shortId([])).toBeNull();
    expect(shortId(null)).toBeNull();
    expect(shortId({ message: 'relation does not exist' })).toBeNull();
  });
  it('embeds it from the privacy-enhanced domain', () => expect(shortEmbed('DULBmMIejO8')).toBe('https://www.youtube-nocookie.com/embed/DULBmMIejO8?autoplay=1&playsinline=1&rel=0'));
  it('links to it on YouTube', () => expect(shortUrl('DULBmMIejO8')).toBe('https://www.youtube.com/shorts/DULBmMIejO8'));
});
