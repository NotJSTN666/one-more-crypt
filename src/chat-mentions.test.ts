import { describe, expect, it } from 'vitest';
import { atQuery, bodyHtml, mentions, pickName, suggest } from './chat-mentions';

describe('chat mentions', () => {
  it('finds a name, whatever its capitals, and only the whole name', () => {
    expect(mentions('gg @rowley nice run', 'Rowley')).toBe(true);
    expect(mentions('@Rowley!', 'Rowley')).toBe(true);
    expect(mentions('@Rowley2 hi', 'Rowley')).toBe(false);
    expect(mentions('email me at a@Rowley', 'Rowley')).toBe(true);
    expect(mentions('Rowley without an at', 'Rowley')).toBe(false);
  });

  it('picks out @names and escapes the rest', () => {
    expect(bodyHtml('hi @Rowley <3', 'rowley')).toBe('hi <b class="chat-at me">@Rowley</b> &#60;3');
    expect(bodyHtml('@Frikaleet gg', 'Rowley')).toBe('<b class="chat-at">@Frikaleet</b> gg');
    expect(bodyHtml('@x is too short')).toBe('@x is too short');
  });

  it('knows when a name is being typed', () => {
    expect(atQuery('hi @ro', 6)).toEqual({ start: 3, query: 'ro' });
    expect(atQuery('@', 1)).toEqual({ start: 0, query: '' });
    expect(atQuery('mail@ro', 7)).toBeNull();
    expect(atQuery('hi @ro there', 12)).toBeNull();
  });

  it('suggests names that start with it, once each', () => {
    expect(suggest('ro', ['Rowley', 'Frikaleet', 'rowley', 'Rook'])).toEqual(['Rowley', 'Rook']);
    expect(suggest('rowley', ['Rowley'])).toEqual([]);
  });

  it('fills in the whole name', () => {
    expect(pickName('hi @ro', 3, 6, 'Rowley')).toEqual({ text: 'hi @Rowley ', caret: 11 });
    expect(pickName('@ro gg', 0, 3, 'Rowley')).toEqual({ text: '@Rowley gg', caret: 8 });
  });
});
