import React from 'react';
import {
  CharacterCard,
  ChatMessage,
  CompanionOutfit,
  EngineConfig,
  MemoryItem,
  MomentsPost,
  UserLocationSnapshot,
  UserPersona,
  WeatherSnapshot,
  WishItem,
} from '../../types';
import { AppHeader } from '../AppHeader';
import { MomentsPanel } from './MomentsPanel';

interface MomentsAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  moments: MomentsPost[];
  coverImage?: string;
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  outfit: CompanionOutfit;
  recentMessages: ChatMessage[];
  memories: MemoryItem[];
  wishes: WishItem[];
  engine: EngineConfig;
  sentCheckinPhotoKeys?: string[];
  usedMomentPhotoKeys?: string[];
  onMarkMomentPhotoUsed?: (photoKey: string) => void;
  onBack: () => void;
  onUpdateMoments: (next: MomentsPost[]) => void;
  onUpdateCoverImage: (nextCover: string) => void;
}

export const MomentsApp: React.FC<MomentsAppProps> = ({
  timeText,
  activeCharacter,
  userPersona,
  moments,
  coverImage,
  weatherSnapshot,
  gpsLocation,
  outfit,
  recentMessages,
  memories,
  wishes,
  engine,
  sentCheckinPhotoKeys = [],
  usedMomentPhotoKeys = [],
  onMarkMomentPhotoUsed,
  onBack,
  onUpdateMoments,
  onUpdateCoverImage,
}) => {
  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] overflow-hidden">
      <AppHeader
        timeText={timeText}
        title="朋友圈"
        tone="dark"
        bgClass="bg-[#F7F8FA] border-zinc-200"
        onBack={onBack}
      />
      <MomentsPanel
        activeCharacter={activeCharacter}
        userPersona={userPersona}
        moments={moments}
        coverImage={coverImage}
        weatherSnapshot={weatherSnapshot}
        gpsLocation={gpsLocation}
        outfit={outfit}
        recentMessages={recentMessages}
        memories={memories}
        wishes={wishes}
        engine={engine}
        sentCheckinPhotoKeys={sentCheckinPhotoKeys}
        usedMomentPhotoKeys={usedMomentPhotoKeys}
        onMarkMomentPhotoUsed={onMarkMomentPhotoUsed}
        onUpdateMoments={onUpdateMoments}
        onUpdateCoverImage={onUpdateCoverImage}
      />
    </div>
  );
};
