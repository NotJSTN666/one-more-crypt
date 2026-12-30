import { describe, expect, it } from 'vitest';
import { shortId, shortUrl } from './recap';

describe('recap shorts', () => {
  it("finds a Daily's Short", () => expect(shortId([{ video_id: 'DULBmMIejO8' }])).toBe('DULBmMIejO8'));
  it('ignores anything that is not a video id', () => {
    expect(shortId([{ video_id: 'not an id' }])).toBeNull();
    expect(shortId([{ video_id: 42 }])).toBeNull();
    expect(shortId([])).toBeNull();
    expect(shortId(null)).toBeNull();
    expect(shortId({ message: 'relation does not exist' })).toBeNull();
  });
  it('links to it on YouTube', () => expect(shortUrl('DULBmMIejO8')).toBe('https://www.youtube.com/shorts/DULBmMIejO8'));
});
