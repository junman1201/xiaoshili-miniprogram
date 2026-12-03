import { nextTick, ref, onUnmounted } from 'vue';
import { onShow, onHide, onUnload } from '@dcloudio/uni-app';
import { takeMotionDirection } from '../motion.js';
// #ifdef H5
import { observeReveals } from '../motion.js';
// #endif

export function usePageMotion() {
  const motionRoot = ref(null);
  const motionClass = ref('motion-page');
  let generation = 0;
  let timer;
  let cleanup = () => {};
  function stop() {
    generation += 1;
    clearTimeout(timer);
    cleanup();
    cleanup = () => {};
    motionClass.value = 'motion-page';
  }
  onShow(async () => {
    stop();
    const current = generation;
    const direction = takeMotionDirection();
    motionClass.value = `motion-page motion-${direction} motion-preparing`;
    await nextTick();
    if (current !== generation) return;
    timer = setTimeout(async () => {
      if (current !== generation) return;
      motionClass.value = `motion-page motion-${direction} motion-enter`;
      await nextTick();
      if (current !== generation) return;
      // #ifdef H5
      const element = motionRoot.value?.$el || motionRoot.value;
      cleanup = observeReveals(element);
      // #endif
    }, 32);
  });
  onHide(stop);
  onUnload(stop);
  onUnmounted(stop);
  return { motionRoot, motionClass };
}
