import { VolumeX } from 'lucide-react';
import socket from '../../services/socket';

export default function EmergencyAlarmButton() {
  const handleEmergencyStop = () => {
    console.log('🚨 EMERGENCY ALARM OFF');

    socket.emit('alarm-force-stop');
  };

  return (
    <button
      type="button"
      onClick={handleEmergencyStop}
      className="
        fixed
        right-5
        bottom-5
        z-[99999]
        flex
        items-center
        gap-2
        rounded-xl
        bg-red-700
        px-2
        py-2
        text-sm
        font-bold
        text-white
        shadow-2xl
        border-2
        border-white
        hover:bg-red-800
        active:scale-95
        transition-all
      "
    >
      <VolumeX size={22} />
      EMERGENCY OFF
    </button>
  );
}
