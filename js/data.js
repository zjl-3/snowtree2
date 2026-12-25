(function () {
  'use strict';

  const CARRIERS = [
    { key: 'snow', name: '雪片', en: 'SNOWFLAKE', hint: '雪片经过时，轻点接住你的答案' },
    { key: 'plane', name: '纸飞机', en: 'PAPER PLANE', hint: '接住一只掠过的纸飞机' },
    { key: 'bubble', name: '气泡', en: 'DREAM BUBBLE', hint: '趁气泡飘远之前，把它收进手心' },
    { key: 'gift', name: '礼物', en: 'WISH GIFT', hint: '选一份此刻最想拆开的礼物' },
    { key: 'star', name: '星星', en: 'SHOOTING STAR', hint: '接住这颗星，它会决定整棵树的魔法' }
  ];

  const QUESTIONS = [
    {
      id: 'wish',
      prompt: '如果今年能带走一样东西，你会接住什么？',
      answers: [
        { id: 'courage', label: '一点勇气', icon: 'crystalBolt', accent: '#ff7188', glow: '#ffb36b', poetic: '勇气' },
        { id: 'joy', label: '满怀快乐', icon: 'sunBurst', accent: '#ffd166', glow: '#ff9e64', poetic: '快乐' },
        { id: 'freedom', label: '自由自在', icon: 'paperWing', accent: '#63e6f2', glow: '#8ca8ff', poetic: '自由' },
        { id: 'luck', label: '好运降临', icon: 'clover', accent: '#78efa4', glow: '#c6f76f', poetic: '好运' },
        { id: 'wealth', label: '财富自由', icon: 'gemCoin', accent: '#ffc857', glow: '#ff8e57', poetic: '丰盛' }
      ]
    },
    {
      id: 'day',
      prompt: '突然多出一整天假期，你想把时间花在哪里？',
      answers: [
        { id: 'game', label: '痛快玩游戏', icon: 'gamepad', accent: '#b58cff', glow: '#6ee7ff' },
        { id: 'book', label: '读完一本好书', icon: 'openBook', accent: '#ff9b78', glow: '#ffd08a' },
        { id: 'cycle', label: '骑车去兜风', icon: 'bicycle', accent: '#63dcff', glow: '#7bf1c5' },
        { id: 'ball', label: '打一场球', icon: 'ball', accent: '#ff855f', glow: '#ffd166' },
        { id: 'rest', label: '什么都不做', icon: 'moonCloud', accent: '#9ebdff', glow: '#d7c7ff' }
      ]
    },
    {
      id: 'companion',
      prompt: '如果一位奇怪伙伴陪你过圣诞，你会选谁？',
      answers: [
        { id: 'cat', label: '会说话的猫', icon: 'cat', accent: '#ffafd0', glow: '#ffd0aa', noun: '猫' },
        { id: 'penguin', label: '不睡觉的企鹅', icon: 'penguin', accent: '#72d9f5', glow: '#a9c7ff', noun: '企鹅' },
        { id: 'fish', label: '会飞的鱼', icon: 'flyingFish', accent: '#59e6bf', glow: '#79e8ff', noun: '飞鱼' },
        { id: 'robot', label: '迷糊机器人', icon: 'robot', accent: '#b4a0ff', glow: '#7de6ef', noun: '机器人' },
        { id: 'bear', label: '憨憨大熊', icon: 'bear', accent: '#e6a16b', glow: '#ffd084', noun: '大熊' }
      ]
    },
    {
      id: 'gift',
      prompt: '送给明年的自己一份礼物，你会选什么？',
      answers: [
        { id: 'savings', label: '一笔存款', icon: 'coinStack', accent: '#ffd166', glow: '#ffae66' },
        { id: 'travel', label: '一场旅行', icon: 'suitcase', accent: '#68ceff', glow: '#8ce8cf' },
        { id: 'chance', label: '新的机会', icon: 'keyStar', accent: '#ff8bd8', glow: '#ffc27c' },
        { id: 'health', label: '健康和活力', icon: 'heartPulse', accent: '#ff7187', glow: '#ff9b73' },
        { id: 'bond', label: '美好的关系', icon: 'linkedHearts', accent: '#ff9dce', glow: '#bda1ff' }
      ]
    },
    {
      id: 'vibe',
      prompt: '最后，这棵树要长成什么气质？',
      answers: [
        { id: 'galaxy', label: '神秘星空', icon: 'galaxy', accent: '#79aaff', glow: '#b793ff', place: '星轨', adj: '神秘的' },
        { id: 'festive', label: '热闹欢乐', icon: 'bells', accent: '#ff6471', glow: '#ffd166', place: '暖灯', adj: '热闹的' },
        { id: 'quirky', label: '奇怪有趣', icon: 'quirkyOrbit', accent: '#9cff6b', glow: '#ff74cf', place: '奇想', adj: '脑洞大开的' },
        { id: 'dreamy', label: '梦幻闪耀', icon: 'dreamMoon', accent: '#ff9be7', glow: '#86e7ff', place: '月梦', adj: '梦幻的' },
        { id: 'wonder', label: '自由奇妙', icon: 'comet', accent: '#5ef2cf', glow: '#ffe17a', place: '风信', adj: '自在的' }
      ]
    }
  ];

  window.SnowData = { CARRIERS, QUESTIONS };
})();
