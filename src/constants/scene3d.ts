/** Vertical datum of the 3D view, in mm. Track elevation 0 is the top of the sleepers. */
export const GROUND_Y = -8;
export const TIE_TOP_Y = 0;
export const RAIL_TOP_Y = 2.6;
export const BALLAST_TOP_Y = -1.4;
/** Room floor: people and furniture are 1:1, so the layout stands at table height. */
export const FLOOR_Y = -850;
/** Room walls are cut low so they never hide the layout. */
export const WALL_TOP_Y = 380;

export const TIE_LENGTH_MM = 30;
export const TIE_SPACING_MM = 7.6;
/** Half width of the ballast bed at ground level; scenery keeps clear of it. */
export const BALLAST_HALF_WIDTH_MM = 24;
/** Hills over tunnels clear a train on level track by this much. */
export const TUNNEL_HILL_HEIGHT_MM = 118;
