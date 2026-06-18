Page({
  data: {
    gameId: '',
    records: [] as any[]
  },

  onLoad(options: any) {
    const gameId = options.gameId

    this.setData({
      gameId
    })

    this.loadRecords()
  },

  loadRecords() {
    const db = wx.cloud.database()

    db.collection('records')
      .where({
        gameId: this.data.gameId
      })
      .orderBy('createdAt', 'desc')
      .get()
      .then(res => {
        const records = res.data.map((record: any) => {
          return {
            ...record,
            timeText: this.formatTime(record.createdAt)
          }
        })

        this.setData({
          records: records
        })
      })
      .catch(err => {
        console.error(err)
      })
  },

  formatTime(date: any) {
    const d = new Date(date)

    const h = String(d.getHours()).padStart(2, '0')
    const m = String(d.getMinutes()).padStart(2, '0')

    return `${h}:${m}`
  }
})