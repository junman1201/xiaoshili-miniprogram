<script setup>
defineProps({ modelValue:Boolean, purpose:{type:String,default:"本次咨询与门店跟进"} });
const emit=defineEmits(['update:modelValue']);
</script>
<template><view class="consent-notice"><checkbox-group @change="emit('update:modelValue',$event.detail.value.includes('agree'))"><label><checkbox value="agree" :checked="modelValue" color="#9B795B" /><text>我已阅读并同意</text></label></checkbox-group><button @click="uni.navigateTo({url:'/pages/legal/index'})">《用户协议与隐私政策》</button><text>以上资料仅用于{{ purpose }}。</text></view></template>
<style scoped>.consent-notice{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-size:12px;color:var(--muted);line-height:1.9;margin:16px 0}.consent-notice label{display:flex;align-items:center;min-height:44px}.consent-notice button{color:var(--brand);font-size:12px;min-height:44px}.consent-notice>text{width:100%}</style>
