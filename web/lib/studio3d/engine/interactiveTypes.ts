import { Vec3, MaterialConfig } from './types';

/**
 * Interactive State representation for an object.
 * Defines position, rotation, scale, and material overrides for transitions.
 */
export interface ObjectStateConfig {
  id: string;
  name: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  material?: Partial<MaterialConfig>;
  visible?: boolean;
}

export type EventTriggerType =
  | 'mouseDown'
  | 'mouseUp'
  | 'mouseHover'
  | 'start'
  | 'lookAt'
  | 'keyDown';

export type EventActionType =
  | 'transitionState'
  | 'playAnimation'
  | 'openUrl'
  | 'triggerSound'
  | 'reset';

/**
 * Event trigger and action connection matching Spline / Blueprint events.
 */
export interface ObjectEventConfig {
  id: string;
  trigger: EventTriggerType;
  action: EventActionType;
  targetStateId?: string;
  url?: string;
  soundUrl?: string;
}
