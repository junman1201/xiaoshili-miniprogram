<script setup>
defineProps({ label: { type: Array, required: true }, lines: { type: Array, required: true } });
</script>

<template>
  <view class="series-heading">
    <view class="series-label"><text v-for="line in label" :key="line">{{ line }}</text></view>
    <view class="series-wordmark" :aria-label="lines.join(' ')">
      <view v-for="(line, row) in lines" :key="row" class="wordmark-line">
        <text v-for="(letter, index) in line.split('')" :key="index" :class="{ raised: index % 4 === 1, lowered: index % 5 === 3 }">{{ letter }}</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.series-heading { position: relative; min-height: 184px; padding: 44px 16px 36px; color: #1c1a17; background: #f7f4ec; }
.series-label { position: absolute; left: 20px; top: 26px; display: flex; flex-direction: column; font-size: 12px; line-height: 1.8; letter-spacing: 1px; }
.series-wordmark { padding-top: 25px; text-align: center; font-family: Didot, 'Bodoni MT', 'Times New Roman', serif; font-weight: 400; font-size: 52px; line-height: .94; letter-spacing: 2px; }
.wordmark-line { display: flex; justify-content: center; }
.wordmark-line + .wordmark-line { margin-top: -2px; }
.wordmark-line text { display: inline-block; }
.raised { transform: translateY(-5px); }
.lowered { transform: translateY(5px); }
@media (max-width: 370px) { .series-wordmark { font-size: 46px; letter-spacing: 1px; } }
</style>
