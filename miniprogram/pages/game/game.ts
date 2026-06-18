Page({
  data: {
    gameId: '',
    roomCode: '',
    players: [] as any[],
    myMemberId: '',
    payAmounts: {} as Record<string, number>,
    hasNavigatedToResult: false
  },

  watcher: null as any,

  onLoad(options: any) {
    const gameId = options.gameId
    const myMemberId = wx.getStorageSync('memberId') || ''

    this.setData({
      gameId,
      myMemberId
    })

    this.loadGame(gameId)
    this.watchGame(gameId)
  },

  onUnload() {
    if (this.watcher) {
      this.watcher.close()
    }
  },

  loadGame(gameId: string) {
    const db = wx.cloud.database()

    db.collection('games')
      .doc(gameId)
      .get()
      .then(res => {
        const game: any = res.data

        this.setData({
          players: game.players || [],
          roomCode: game.roomCode || ''
        })

        if (game.status === 'finished') {
          this.goToResult(game.players || [])
        }
      })
      .catch(err => {
        console.error(err)

        wx.showToast({
          title: '加载失败',
          icon: 'error'
        })
      })
  },

  watchGame(gameId: string) {
    const db = wx.cloud.database()

    this.watcher = db.collection('games')
      .doc(gameId)
      .watch({
        onChange: snapshot => {
          const docs = snapshot.docs

          if (!docs || docs.length === 0) {
            return
          }

          const game: any = docs[0]

          this.setData({
            players: game.players || [],
            roomCode: game.roomCode || ''
          })

          if (game.status === 'finished') {
            this.goToResult(game.players || [])
          }
        },

        onError: err => {
          console.error('监听失败', err)

          wx.showToast({
            title: '同步失败',
            icon: 'error'
          })
        }
      })
  },

  onPayAmountInput(e: any) {
    const memberId = e.currentTarget.dataset.memberId
    const value = Number(e.detail.value || 0)

    this.setData({
      payAmounts: {
        ...this.data.payAmounts,
        [memberId]: value
      }
    })
  },

  recordPayment() {
    const db = wx.cloud.database()
    const gameId = this.data.gameId
    const myMemberId = this.data.myMemberId
    const payAmounts = this.data.payAmounts
  
    const totalPay = Object.values(payAmounts).reduce((sum, value) => {
      return sum + Number(value || 0)
    }, 0)
  
    if (totalPay <= 0) {
      wx.showToast({
        title: '请输入支出',
        icon: 'none'
      })
      return
    }
  
    db.collection('games')
      .doc(gameId)
      .get()
      .then(res => {
        const game: any = res.data
        const latestPlayers = game.players || []
  
        const payer = latestPlayers.find((player: any) => {
          return player.memberId === myMemberId
        })
  
        const payments = latestPlayers
          .filter((player: any) => {
            return Number(payAmounts[player.memberId] || 0) > 0
          })
          .map((player: any) => {
            return {
              receiverMemberId: player.memberId,
              receiverName: player.name,
              amount: Number(payAmounts[player.memberId] || 0)
            }
          })
  
        const newPlayers = latestPlayers.map((player: any) => {
          const amount = Number(payAmounts[player.memberId] || 0)
  
          if (player.memberId === myMemberId) {
            return {
              ...player,
              score: Number(player.score || 0) - totalPay
            }
          }
  
          if (amount > 0) {
            return {
              ...player,
              score: Number(player.score || 0) + amount
            }
          }
  
          return player
        })
  
        return db.collection('records')
          .add({
            data: {
              gameId,
              payerMemberId: myMemberId,
              payerName: payer ? payer.name : '未知玩家',
              payments,
              totalPay,
              createdAt: new Date()
            }
          })
          .then(() => {
            return db.collection('games')
              .doc(gameId)
              .update({
                data: {
                  players: newPlayers,
                  updatedAt: new Date()
                }
              })
          })
      })
      .then(() => {
        this.setData({
          payAmounts: {}
        })
  
        wx.showToast({
          title: '已记录',
          icon: 'success'
        })
      })
      .catch(err => {
        console.error(err)
  
        wx.showToast({
          title: '记录失败',
          icon: 'error'
        })
      })
  },

  goResult() {
    wx.showModal({
      title: '确认结算？',
      content: '结算后所有玩家都会进入结算页，本局将无法继续记账。',
      confirmText: '确认结算',
      cancelText: '再想想',
      success: (res) => {
        if (!res.confirm) {
          return
        }
  
        const db = wx.cloud.database()
  
        db.collection('games')
          .doc(this.data.gameId)
          .update({
            data: {
              status: 'finished',
              finalPlayers: this.data.players,
              finishedAt: new Date()
            }
          })
          .catch(err => {
            console.error(err)
  
            wx.showToast({
              title: '结算失败',
              icon: 'error'
            })
          })
      }
    })
  },

  goToResult(players: any[]) {
    if (this.data.hasNavigatedToResult) {
      return
    }

    this.setData({
      hasNavigatedToResult: true
    })

    wx.setStorageSync('finalPlayers', players)

    wx.navigateTo({
      url: '/pages/result/result'
    })
  },

  copyRoomCode() {
    wx.setClipboardData({
      data: this.data.roomCode,
      success() {
        wx.showToast({
          title: '已复制'
        })
      }
    })
  },

  goHistory() {
    wx.navigateTo({
      url: `/pages/history/history?gameId=${this.data.gameId}`
    })
  },

  undoLastRecord() {
    wx.showModal({
      title: '撤销上一笔？',
      content: '将撤销本局最新一条记账记录，所有玩家分数会同步回退。',
      confirmText: '撤销',
      cancelText: '取消',
  
      success: (modalRes) => {
        if (!modalRes.confirm) {
          return
        }
  
        const db = wx.cloud.database()
        const gameId = this.data.gameId
  
        db.collection('records')
          .where({
            gameId
          })
          .orderBy('createdAt', 'desc')
          .limit(1)
          .get()
          .then(recordRes => {
            const record: any = recordRes.data[0]
  
            if (!record) {
              wx.showToast({
                title: '没有可撤销记录',
                icon: 'none'
              })
              return
            }
  
            return db.collection('games')
              .doc(gameId)
              .get()
              .then(gameRes => {
                const game: any = gameRes.data
                const latestPlayers = game.players || []
  
                const newPlayers = latestPlayers.map((player: any) => {
                  if (player.memberId === record.payerMemberId) {
                    return {
                      ...player,
                      score: Number(player.score || 0) + Number(record.totalPay || 0)
                    }
                  }
  
                  const payment = record.payments.find((item: any) => {
                    return item.receiverMemberId === player.memberId
                  })
  
                  if (payment) {
                    return {
                      ...player,
                      score: Number(player.score || 0) - Number(payment.amount || 0)
                    }
                  }
  
                  return player
                })
  
                return db.collection('games')
                  .doc(gameId)
                  .update({
                    data: {
                      players: newPlayers,
                      updatedAt: new Date()
                    }
                  })
                  .then(() => {
                    return db.collection('records')
                      .doc(record._id)
                      .remove()
                  })
              })
          })
          .then(() => {
            wx.showToast({
              title: '已撤销',
              icon: 'success'
            })
          })
          .catch(err => {
            console.error(err)
  
            wx.showToast({
              title: '撤销失败',
              icon: 'error'
            })
          })
      }
    })
  }
})