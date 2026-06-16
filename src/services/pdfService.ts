import PdfMake from 'pdfmake/build/pdfmake'
import pdfFonts from 'pdfmake/build/vfs_fonts'
import dayjs from 'dayjs'
import { statisticsService } from './statisticsService'
import { maintenanceService } from './maintenanceService'
import { db } from '@/store/database'
import type { TDocumentDefinitions } from 'pdfmake/interfaces'

try {
  const fonts = pdfFonts as any
  if (fonts.pdfMake && fonts.pdfMake.vfs) {
    (PdfMake as any).vfs = fonts.pdfMake.vfs
  } else if (fonts.vfs) {
    (PdfMake as any).vfs = fonts.vfs
  } else if (typeof fonts === 'object') {
    (PdfMake as any).vfs = fonts
  }
} catch (e) {
  console.warn('PDF fonts initialization failed:', e)
}

export class PdfService {
  async generateMonthlyReport(year: number, month: number): Promise<void> {
    const startDate = dayjs(`${year}-${month.toString().padStart(2, '0')}-01`)
    const endDate = startDate.endOf('month')

    const stats = statisticsService.getSummaryStatistics({
      start: startDate.format('YYYY-MM-DD'),
      end: endDate.format('YYYY-MM-DD')
    })

    const topBookings = db.find('bookings', b =>
      dayjs(b.checkInDate).isSame(startDate, 'month')
    ).sort((a, b) => b.totalPrice - a.totalPrice).slice(0, 5)

    const topBanquets = db.find('banquetBookings', b =>
      dayjs(b.startTime).isSame(startDate, 'month')
    ).sort((a, b) => b.totalAmount - a.totalAmount).slice(0, 5)

    const maintenanceCost = maintenanceService.getMonthlyMaintenanceCost(year, month)

    const purchaseRequests = db.getAll('purchaseRequests')
    const monthlyPurchaseRequests = purchaseRequests.filter(r =>
      dayjs(r.createdAt).isSame(startDate, 'month')
    )
    const pendingCount = monthlyPurchaseRequests.filter(r => r.status === 'pending').length
    const approvedCount = monthlyPurchaseRequests.filter(r => r.status === 'approved').length
    const completedCount = monthlyPurchaseRequests.filter(r => r.status === 'completed').length

    const lowInventoryParts = db.find('spareParts', p => p.quantity <= p.reorderLevel)

    const docDefinition: TDocumentDefinitions = {
      content: [
        {
          text: `${year}年${month}月 酒店运营报告`,
          fontSize: 24,
          bold: true,
          alignment: 'center',
          margin: [0, 0, 0, 20]
        },
        {
          text: `报告期: ${startDate.format('YYYY年MM月DD日')} - ${endDate.format('YYYY年MM月DD日')}`,
          fontSize: 12,
          alignment: 'center',
          margin: [0, 0, 0, 30]
        },
        {
          text: '一、经营总览',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', '*'],
            body: [
              ['总收入', `¥${stats.totalRevenue.toLocaleString()}`],
              ['平均入住率', `${stats.avgOccupancy.toFixed(1)}%`],
              ['总预订数', `${stats.totalBookings} 单`],
              ['总宴会数', `${stats.totalBanquets} 场`],
              ['总餐厅订单', `${stats.totalOrders} 单`],
              ['宴会平均消费', `¥${stats.avgBanquetSpending.toLocaleString()}`]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '二、收入构成分析',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', '*', '*'],
            body: [
              ['项目', '金额(元)', '占比'],
              ['客房收入', `¥${stats.revenueBreakdown.room.toLocaleString()}`, `${((stats.revenueBreakdown.room / stats.totalRevenue) * 100).toFixed(1)}%`],
              ['餐饮收入', `¥${stats.revenueBreakdown.restaurant.toLocaleString()}`, `${((stats.revenueBreakdown.restaurant / stats.totalRevenue) * 100).toFixed(1)}%`],
              ['宴会收入', `¥${stats.revenueBreakdown.banquet.toLocaleString()}`, `${((stats.revenueBreakdown.banquet / stats.totalRevenue) * 100).toFixed(1)}%`],
              ['康体收入', `¥${stats.revenueBreakdown.facility.toLocaleString()}`, `${((stats.revenueBreakdown.facility / stats.totalRevenue) * 100).toFixed(1)}%`],
              ['合计', `¥${stats.totalRevenue.toLocaleString()}`, '100%']
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '三、每日经营数据',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
            body: [
              ['日期', '总收入(元)', '入住率(%)', '预订数', '宴会数', '订单数'],
              ...stats.dailyStats.slice(-15).map(s => [
                s.date,
                s.revenue.toLocaleString(),
                s.occupancyRate.toFixed(1),
                s.totalBookings.toString(),
                s.totalBanquets.toString(),
                s.totalRestaurantOrders.toString()
              ])
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '四、设备利用率',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', '*'],
            body: [
              ['设备类型', '平均利用率(%)'],
              ...Object.entries(stats.avgEquipmentUtilization).map(([type, rate]) => [
                this.getEquipmentTypeName(type),
                rate.toFixed(1)
              ])
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '五、TOP5 客房预订',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['auto', '*', 'auto', 'auto', 'auto'],
            body: [
              ['排名', '房间号', '入住日期', '离店日期', '金额(元)'],
              ...topBookings.map((b, i) => {
                const room = db.getById('rooms', b.roomId)
                return [
                  (i + 1).toString(),
                  room?.roomNumber || 'N/A',
                  b.checkInDate,
                  b.checkOutDate,
                  b.totalPrice.toLocaleString()
                ]
              })
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '六、TOP5 宴会活动',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['auto', '*', '*', 'auto', 'auto'],
            body: [
              ['排名', '客户名称', '活动类型', '人数', '金额(元)'],
              ...topBanquets.map((b, i) => [
                (i + 1).toString(),
                b.customerName,
                this.getEventTypeName(b.eventType),
                b.guestCount.toString(),
                b.totalAmount.toLocaleString()
              ])
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '七、维保成本分析',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', '*'],
            body: [
              ['本月维保总成本', `¥${maintenanceCost.totalCost.toLocaleString()}`],
              ['人工成本', `¥${maintenanceCost.laborCost.toLocaleString()}`],
              ['备件成本', `¥${maintenanceCost.partsCost.toLocaleString()}`]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '备件消耗明细',
          fontSize: 14,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', 'auto', 'auto'],
            body: [
              ['备件名称', '使用数量', '成本金额(元)'],
              ...maintenanceCost.partsUsed.map(p => [
                p.name,
                p.quantity.toString(),
                p.cost.toLocaleString()
              ])
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '采购申请统计',
          fontSize: 14,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', '*', '*'],
            body: [
              ['本月发起数', '已批准数', '已完成数'],
              [monthlyPurchaseRequests.length.toString(), approvedCount.toString(), completedCount.toString()]
            ]
          },
          margin: [0, 0, 0, 20]
        },
        {
          text: '八、备件库存状态',
          fontSize: 16,
          bold: true,
          margin: [0, 10, 0, 10]
        },
        {
          text: lowInventoryParts.length === 0 ? '当前无低于警戒线的备件' : '以下备件库存低于警戒线，请及时补充：',
          fontSize: 12,
          margin: [0, 0, 0, 10]
        },
        {
          style: 'tableExample',
          table: {
            widths: ['*', 'auto', 'auto', 'auto'],
            body: [
              ['备件名称', '当前库存', '警戒线', '单价(元)'],
              ...lowInventoryParts.map(p => [
                p.name,
                p.quantity.toString(),
                p.reorderLevel.toString(),
                p.unitPrice.toLocaleString()
              ])
            ]
          },
          margin: [0, 0, 0, 20]
        }
      ],
      styles: {
        tableExample: {
          margin: [0, 5, 0, 15]
        }
      },
      defaultStyle: {
        font: 'Roboto'
      }
    }

    return new Promise((resolve) => {
      PdfMake.createPdf(docDefinition).download(
        `酒店运营报告_${year}年${month}月.pdf`,
        () => resolve()
      )
    })
  }

  private getEquipmentTypeName(type: string): string {
    const names: Record<string, string> = {
      'HVAC': '空调暖通',
      'Elevator': '电梯',
      'AudioVisual': '音视频',
      'Refrigeration': '制冷设备',
      'Pool': '泳池设备',
      'Power': '电力设备',
      'Boiler': '锅炉',
      'Safety': '消防安防'
    }
    return names[type] || type
  }

  private getEventTypeName(type: string): string {
    const names: Record<string, string> = {
      'wedding': '婚礼',
      'conference': '会议',
      'banquet': '宴会',
      'meeting': '小型会议',
      'other': '其他'
    }
    return names[type] || type
  }
}

export const pdfService = new PdfService()
