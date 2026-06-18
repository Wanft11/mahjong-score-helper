Page({
  data: {
    players: []
  },

  onLoad() {
    const players = wx.getStorageSync('finalPlayers') || []

    this.setData({
      players
    })
  },

  backHome() {
    wx.reLaunch({
      url: '/pages/index/index'
    })
  }
})