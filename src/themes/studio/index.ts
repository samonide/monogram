import type { ComponentType } from "preact";
import type { StudioThemeId } from "../../schema/portfolio";
import { ArchivalTheme } from "./ArchivalTheme";
import { AtelierTheme } from "./AtelierTheme";
import { BroadsheetTheme } from "./BroadsheetTheme";
import { GalleriaTheme } from "./GalleriaTheme";
import { MonographTheme, type StudioThemeRenderProps } from "./MonographTheme";
import { ObsidianTheme } from "./ObsidianTheme";

export type { StudioThemeRenderProps };

export const STUDIO_THEME_COMPONENTS: Record<
  StudioThemeId,
  ComponentType<StudioThemeRenderProps>
> = {
  monograph: MonographTheme,
  obsidian: ObsidianTheme,
  atelier: AtelierTheme,
  broadsheet: BroadsheetTheme,
  galleria: GalleriaTheme,
  archival: ArchivalTheme,
};

export {
  MonographTheme,
  ObsidianTheme,
  AtelierTheme,
  BroadsheetTheme,
  GalleriaTheme,
  ArchivalTheme,
};
