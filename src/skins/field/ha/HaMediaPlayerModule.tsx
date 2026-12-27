import { useHaMediaPlayer, useHaMoreInfo } from "@dashhaus/core";
import type { HaMediaPlayerOptions } from "@dashhaus/core";
import { MediaPlayerModule } from "../cards/mediaPlayer/MediaPlayerModule";
import type { MediaPlayerModuleProps } from "../cards/mediaPlayer/MediaPlayerModule";

export interface HaMediaPlayerModuleProps extends HaMediaPlayerOptions, Pick<MediaPlayerModuleProps, "footprint" | "quiet" | "defaultOpen"> {
  entityId: string;
}

/**
 * A live media player module: the useHaMediaPlayer hook above field's module. Its panel's Open key (under Home Assistant)
 * opens Home Assistant's own player (`useHaMoreInfo`) where the host has it. `quiet` is the dashboard's: no progress
 * rule and no running clock.
 */
export function HaMediaPlayerModule({ entityId, footprint, quiet, defaultOpen, ...options }: HaMediaPlayerModuleProps) {
  const { entity, history, actions } = useHaMediaPlayer(entityId, options);
  const openMore = useHaMoreInfo(entityId);
  return (
    <MediaPlayerModule
      entity={entity}
      history={history}
      {...actions}
      footprint={footprint}
      quiet={quiet}
      onOpenMore={openMore}
      defaultOpen={defaultOpen}
    />
  );
}
