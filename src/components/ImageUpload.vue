<script setup>
import { ref } from 'vue';
import { request, toast, assetUrl } from '../api.js';
const props=defineProps({modelValue:{type:String,default:''}});
const emit=defineEmits(['update:modelValue']);
const busy=ref(false);
async function choose() {
 if(busy.value) return;
 busy.value=true;
 try {
  const chosen=await new Promise((resolve,reject)=>uni.chooseImage({count:1,sourceType:['album'],sizeType:['compressed'],success:resolve,fail:reject}));
  let data;
  // #ifdef H5
  const blob=await (await fetch(chosen.tempFilePaths[0])).blob();
  if(blob.size>1400000) throw new Error('图片请压缩到 1.3 MB 以内');
  data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});
  // #endif
  // #ifdef MP-WEIXIN
  data=await new Promise((resolve,reject)=>uni.getFileSystemManager().readFile({filePath:chosen.tempFilePaths[0],encoding:'base64',success:r=>resolve(r.data),fail:reject}));
  // #endif
  if(!data||data.length>1900000) throw new Error('图片请压缩到 1.3 MB 以内');
  const result=await request('/admin/uploads',{method:'POST',data:{data}});
  emit('update:modelValue',result.url);
  toast('图片已上传，保存内容后生效','success');
 } catch(error) {if(!String(error.errMsg||error.message).includes('cancel')) toast(error.message||'图片上传失败，请重试');}
 finally {busy.value=false;}
}
</script>
<template><view class="image-upload"><image v-if="modelValue" :src="assetUrl(modelValue)" mode="aspectFit" /><button class="secondary-button" :disabled="busy" @click="choose">{{ busy?'正在上传…':'上传 / 更换图片' }}</button><text>JPG、PNG、WebP，最大 1.3 MB；保存前不影响已发布页面。</text></view></template>
<style scoped>.image-upload{display:flex;flex-direction:column;gap:12px}.image-upload image{width:100%;height:150px;background:var(--color-bg-warm)}.image-upload button{min-height:44px}.image-upload text{font-size:12px;line-height:1.8;color:var(--muted)}</style>
