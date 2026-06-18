Page({
  data: {
    roomCode: '',
    nickname: ''
  },

  onLoad(options: any) {
    const savedNickname = wx.getStorageSync('nickname') || ''
    const roomCode = options.roomCode || ''

    this.setData({
      nickname: savedNickname,
      roomCode
    })
  },

  getMemberId() {
    let memberId = wx.getStorageSync('memberId')

    if (!memberId) {
      memberId = `m_${Date.now()}_${Math.floor(Math.random() * 100000)}`
      wx.setStorageSync('memberId', memberId)
    }

    return memberId
  },

  onRoomCodeInput(e: any) {
    this.setData({
      roomCode: e.detail.value.toUpperCase()
    })
  },

  onNicknameInput(e: any) {
    this.setData({
      nickname: e.detail.value
    })
  },

  joinGame() {
    const db = wx.cloud.database()

    const roomCode = this.data.roomCode.trim().toUpperCase()
    const nickname = this.data.nickname.trim()
    const memberId = this.getMemberId()

    if (!roomCode) {
      wx.showToast({
        title: '请输入房间号',
        icon: 'none'
      })
      return
    }

    if (!nickname) {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      })
      return
    }

    wx.setStorageSync('nickname', nickname)
    wx.setStorageSync('memberId', memberId)

    db.collection('games')
      .where({
        roomCode
      })
      .get()
      .then(res => {
        const game: any = res.data[0]

        if (!game) {
          wx.showToast({
            title: '房间不存在',
            icon: 'error'
          })
          return
        }

        const players = game.players || []

        const existingPlayer = players.find((player: any) => {
          return player.memberId === memberId
        })

        let newPlayers = []

        if (existingPlayer) {
          newPlayers = players.map((player: any) => {
            if (player.memberId === memberId) {
              return {
                ...player,
                name: nickname
              }
            }

            return player
          })
        } else {
          newPlayers = [
            ...players,
            {
              memberId,
              name: nickname,
              score: 0,
              joinedAt: new Date()
            }
          ]
        }

        return db.collection('games')
          .doc(game._id)
          .update({
            data: {
              players: newPlayers,
              updatedAt: new Date()
            }
          })
          .then(() => {
            wx.navigateTo({
              url: `/pages/game/game?gameId=${game._id}`
            })
          })
      })
      .catch(err => {
        console.error(err)

        wx.showToast({
          title: '加入失败',
          icon: 'error'
        })
      })
  }
})