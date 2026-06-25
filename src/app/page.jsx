'use client';

import { useState } from 'react';
import LandingPage from '@/components/LandingPage';
import InterviewRoom from '@/components/InterviewRoom';
import FeedbackScreen from '@/components/FeedbackScreen';

export default function Home() {
  const [screen, setScreen] = useState('landing');
  const [selectedRole, setSelectedRole] = useState(null);
  const [results, setResults] = useState([]);
  const [interviewKey, setInterviewKey] = useState(0);

  function handleStart(role) {
    setSelectedRole(role);
    setInterviewKey((k) => k + 1);
    setScreen('interview');
  }

  function handleComplete(r) {
    setResults(r);
    setScreen('feedback');
  }

  function handleRetry() {
    setResults([]);
    setInterviewKey((k) => k + 1);
    setScreen('interview');
  }

  function handleChangeRole() {
    setSelectedRole(null);
    setResults([]);
    setScreen('landing');
  }

  if (screen === 'interview') {
    return (
      <InterviewRoom
        key={interviewKey}
        role={selectedRole}
        onEnd={handleChangeRole}
        onComplete={handleComplete}
      />
    );
  }

  if (screen === 'feedback') {
    return (
      <FeedbackScreen
        results={results}
        role={selectedRole}
        onRetry={handleRetry}
        onChangeRole={handleChangeRole}
      />
    );
  }

  return <LandingPage onStart={handleStart} />;
}
