Page({
  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''

    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length))
    }

    return code
  },

  startGame() {
    const db = wx.cloud.database()
    const roomCode = this.generateRoomCode()

    db.collection('games').add({
      data: {
        roomCode,
        players: [],
        status: 'playing',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    })
    .then(() => {
      wx.navigateTo({
        url: `/pages/join/join?roomCode=${roomCode}`
      })
    })
    .catch(err => {
      console.error(err)

      wx.showToast({
        title: '创建失败',
        icon: 'error'
      })
    })
  }
})