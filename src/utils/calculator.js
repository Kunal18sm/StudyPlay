import { formatDuration } from './youtubeApi';

/**
 * Calculates course completion progress and remaining time.
 */
export function calculateProgress({ totalVideos, watchedVideos, totalSeconds, watchedSeconds }) {
  const remainingVideos = Math.max(0, totalVideos - watchedVideos);
  const remainingSeconds = Math.max(0, totalSeconds - watchedSeconds);
  const completionPercentage = totalVideos > 0 ? Math.round((watchedVideos / totalVideos) * 100) : 0;

  return {
    remainingVideos,
    remainingSeconds,
    remainingDurationFormatted: formatDuration(remainingSeconds),
    completionPercentage,
    isCompleted: totalVideos > 0 && remainingVideos === 0,
  };
}

/**
 * Calculates current streak and study logs from watched video history
 */
export function calculateStreak(studyLogs) {
  if (!studyLogs || Object.keys(studyLogs).length === 0) {
    return { currentStreak: 0, longestStreak: 0, todayMinutes: 0, todayVideos: 0 };
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const todayData = studyLogs[todayStr] || { videos: 0, minutes: 0 };

  const dates = Object.keys(studyLogs)
    .filter((d) => (studyLogs[d].videos || 0) > 0)
    .sort()
    .reverse();

  if (dates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, todayMinutes: todayData.minutes, todayVideos: todayData.videos };
  }

  let currentStreak = 0;
  let checkDate = new Date();
  
  // If no activity today, check if yesterday had activity to continue streak
  const checkStr = checkDate.toISOString().split('T')[0];
  if (!studyLogs[checkStr] || studyLogs[checkStr].videos === 0) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  while (true) {
    const dStr = checkDate.toISOString().split('T')[0];
    if (studyLogs[dStr] && studyLogs[dStr].videos > 0) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    currentStreak,
    todayMinutes: todayData.minutes || 0,
    todayVideos: todayData.videos || 0,
  };
}
