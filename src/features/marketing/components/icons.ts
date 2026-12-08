import {
  ArrowsSplitIcon,
  BellRingingIcon,
  ChatCircleTextIcon,
  EnvelopeSimpleIcon,
  FlowArrowIcon,
  FunnelSimpleIcon,
  HandWavingIcon,
  HeartIcon,
  HourglassIcon,
  InstagramLogoIcon,
  LightningIcon,
  MegaphoneIcon,
  NewspaperIcon,
  QuestionIcon,
  RobotIcon,
  ShuffleIcon,
  TagIcon,
  TextboxIcon,
  UserSwitchIcon,
  VideoConferenceIcon,
  WhatsappLogoIcon,
  type Icon,
} from "@/components/ui/icon";
import type { EmailTemplateCategory, FlowActionKind, FlowChannel, FlowStepKind } from "../types";

export const stepIcons: Record<FlowStepKind, Icon> = {
  trigger: LightningIcon,
  message: ChatCircleTextIcon,
  input: QuestionIcon,
  ai: RobotIcon,
  actions: TagIcon,
  condition: ArrowsSplitIcon,
  randomizer: ShuffleIcon,
  delay: HourglassIcon,
  jump: FlowArrowIcon,
};

export const channelIcons: Record<FlowChannel, Icon> = {
  instagram: InstagramLogoIcon,
  whatsapp: WhatsappLogoIcon,
  email: EnvelopeSimpleIcon,
};

export const actionIcons: Record<FlowActionKind, Icon> = {
  "add-tag": TagIcon,
  "remove-tag": TagIcon,
  "create-opportunity": FunnelSimpleIcon,
  assign: UserSwitchIcon,
  "set-field": TextboxIcon,
  "notify-team": BellRingingIcon,
};

export const categoryIcons: Record<EmailTemplateCategory, Icon> = {
  "boas-vindas": HandWavingIcon,
  newsletter: NewspaperIcon,
  oferta: MegaphoneIcon,
  relacionamento: HeartIcon,
  evento: VideoConferenceIcon,
  simples: EnvelopeSimpleIcon,
};
