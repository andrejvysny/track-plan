import type { DragEvent } from 'react';
import type {
  AreaMaterial,
  PathMaterial,
  SceneryObjectType,
  SceneryTool,
} from '../../types/scenery';
import {
  AREA_DEFINITIONS,
  OBJECT_CATEGORIES,
  OBJECT_DEFINITIONS,
  PATH_DEFINITIONS,
} from '../../constants/scenery';
import { SceneryObjectArt } from './illustrated/SceneryObjectSvg';
import { headingStyles, tileStyles } from './paletteStyles';

interface SceneryPaletteProps {
  tool: SceneryTool | null;
  onToolChange: (tool: SceneryTool | null) => void;
}

const AREAS = Object.keys(AREA_DEFINITIONS) as AreaMaterial[];
const PATHS = Object.keys(PATH_DEFINITIONS) as PathMaterial[];
const OBJECTS = Object.keys(OBJECT_DEFINITIONS) as SceneryObjectType[];

function ObjectIcon({ objectType }: { objectType: SceneryObjectType }) {
  const { widthMm, depthMm } = OBJECT_DEFINITIONS[objectType];
  const size = Math.max(widthMm, depthMm) * 1.15;
  return (
    <svg
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      className="h-8 w-8 shrink-0 rounded bg-[#9db67c]"
      aria-hidden
    >
      <SceneryObjectArt objectType={objectType} />
    </svg>
  );
}

export function SceneryPalette({ tool, onToolChange }: SceneryPaletteProps) {
  const handleDragStart = (event: DragEvent<HTMLButtonElement>, objectType: SceneryObjectType) => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(
      'application/json',
      JSON.stringify({ type: 'scenery-object', objectType })
    );
  };

  return (
    <div>
      <p className="text-[11px] text-slate-400">
        Terrain and strips: drag freehand, or click points and press Enter. Later shapes are drawn
        on top.
      </p>

      <h3 className={headingStyles}>Terrain</h3>
      <div className="grid grid-cols-2 gap-1">
        {AREAS.map((material) => {
          const isActive = tool?.kind === 'area' && tool.material === material;
          return (
            <button
              key={material}
              type="button"
              aria-pressed={isActive}
              onClick={() => onToolChange(isActive ? null : { kind: 'area', material })}
              className={tileStyles(isActive)}
            >
              <span
                className="h-4 w-4 shrink-0 rounded-sm"
                style={{ background: AREA_DEFINITIONS[material].swatch }}
              />
              {AREA_DEFINITIONS[material].label}
            </button>
          );
        })}
      </div>

      <h3 className={headingStyles}>Roads, water &amp; strips</h3>
      <div className="grid grid-cols-2 gap-1">
        {PATHS.map((material) => {
          const isActive = tool?.kind === 'path' && tool.material === material;
          return (
            <button
              key={material}
              type="button"
              aria-pressed={isActive}
              onClick={() => onToolChange(isActive ? null : { kind: 'path', material })}
              className={tileStyles(isActive)}
            >
              <span
                className="h-1.5 w-4 shrink-0 rounded-sm"
                style={{ background: PATH_DEFINITIONS[material].swatch }}
              />
              {PATH_DEFINITIONS[material].label}
            </button>
          );
        })}
      </div>

      {OBJECT_CATEGORIES.map((category) => (
        <section key={category}>
          <h3 className={headingStyles}>{category}</h3>
          <div className="grid grid-cols-2 gap-1">
            {OBJECTS.filter((type) => OBJECT_DEFINITIONS[type].category === category).map(
              (objectType) => {
                const isActive = tool?.kind === 'object' && tool.objectType === objectType;
                return (
                  <button
                    key={objectType}
                    type="button"
                    draggable
                    aria-pressed={isActive}
                    onDragStart={(event) => handleDragStart(event, objectType)}
                    onClick={() => onToolChange(isActive ? null : { kind: 'object', objectType })}
                    className={tileStyles(isActive)}
                  >
                    <ObjectIcon objectType={objectType} />
                    {OBJECT_DEFINITIONS[objectType].label}
                  </button>
                );
              }
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
