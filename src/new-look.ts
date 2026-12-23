// The new look (choice screens as places, boss entrances and deaths, heroes with bodies of
// their own, the last pixel icons, stone behind the board) opens with Daily #74: Saturday,
// December 26, 2026, midnight Central. Looks only: nothing here may touch the rules.

export const NEW_LOOK_OPENS = Date.UTC(2026, 11, 26, 6);

let open = false;

/** Whether the new look is on. Asked as things are drawn, so a page left open changes over too. */
export const newLook = () => (open ||= Date.now() >= NEW_LOOK_OPENS);
