/**
 * Nội dung trang Chính sách quyền riêng tư, Điều khoản dịch vụ, Hướng dẫn (lấy từ Figma: 21–24).
 * Mỗi mục: id (dùng cho mục lục), nav (tên ngắn ở mục lục), title, blocks.
 * Block: chuỗi = đoạn văn | { list: [...] } = danh sách gạch đầu dòng | { steps: [[tiêu đề, mô tả]] } = các bước
 */

export type Block = string | { list: string[] } | { steps: [string, string][] }

export interface DocSection {
  id: string
  nav: string
  title: string
  blocks: Block[]
}

export const PRIVACY: DocSection[] = [
  {
    id: 'pham-vi',
    nav: 'Phạm vi áp dụng',
    title: '01. Phạm vi áp dụng',
    blocks: [
      'Chính sách áp dụng cho thông tin cá nhân được cung cấp hoặc phát sinh khi bạn truy cập và sử dụng UIT Connect - nền tảng kết nối doanh nghiệp với sinh viên Trường Đại học Công nghệ Thông tin, ĐHQG-HCM.',
      'Đối tượng áp dụng gồm khách truy cập, sinh viên, đại diện doanh nghiệp và các cá nhân tham gia hoạt động kết nối trên nền tảng. Chính sách giải thích cách thu thập, sử dụng, chia sẻ và bảo vệ dữ liệu, cũng như cách bạn thực hiện quyền liên quan. Thông tin của bên thứ ba được xử lý theo chính sách riêng của bên đó.',
    ],
  },
  {
    id: 'thong-tin-thu-thap',
    nav: 'Thông tin thu thập',
    title: '02. Thông tin thu thập',
    blocks: [
      'Thông tin có thể được cung cấp trực tiếp khi đăng ký, cập nhật hồ sơ, đăng bài hoặc liên hệ hỗ trợ; một số dữ liệu kỹ thuật phát sinh khi bạn sử dụng nền tảng. Tùy theo vai trò và tính năng, dữ liệu có thể bao gồm:',
      {
        list: [
          'Sinh viên: họ tên, email, số điện thoại, trường, chuyên ngành, kỹ năng, hồ sơ nhóm và sản phẩm giới thiệu.',
          'Doanh nghiệp: tên đơn vị, thông tin người đại diện, thông tin liên hệ, bài toán và nhu cầu hợp tác.',
          'Hoạt động kết nối: yêu cầu trao đổi, nội dung bạn chia sẻ, phản hồi và lịch sử xử lý yêu cầu.',
          'Dữ liệu kỹ thuật: địa chỉ IP, thiết bị, trình duyệt, nhật ký truy cập và cookie.',
        ],
      },
      'Bạn cần cung cấp thông tin chính xác, cập nhật khi có thay đổi và chỉ chia sẻ dữ liệu của người khác khi có căn cứ phù hợp.',
    ],
  },
  {
    id: 'muc-dich',
    nav: 'Mục đích sử dụng',
    title: '03. Mục đích sử dụng',
    blocks: [
      'Thông tin được xử lý để vận hành các chức năng của nền tảng và hỗ trợ hoạt động hợp tác giữa sinh viên với doanh nghiệp.',
      {
        list: [
          'Tạo, xác thực và quản lý tài khoản người dùng.',
          'Hiển thị hồ sơ, bài đăng và hỗ trợ tìm kiếm đối tác phù hợp.',
          'Gửi thông báo về yêu cầu kết nối, tiến trình hợp tác và hỗ trợ.',
          'Phát hiện hành vi bất thường, bảo vệ tài khoản và cải thiện trải nghiệm.',
          'Tổng hợp số liệu để đánh giá hiệu quả hoạt động; ưu tiên dữ liệu đã ẩn danh khi phù hợp.',
          'Tiếp nhận phản ánh, giải quyết khiếu nại và thực hiện nghĩa vụ pháp lý.',
        ],
      },
      'Thông tin giới thiệu hoặc khảo sát không thiết yếu chỉ được gửi trên cơ sở phù hợp; bạn có thể yêu cầu ngừng nhận qua kênh hỗ trợ. Việc từ chối không ảnh hưởng đến các thông báo cần thiết cho tài khoản.',
    ],
  },
  {
    id: 'chia-se',
    nav: 'Chia sẻ thông tin',
    title: '04. Chia sẻ thông tin',
    blocks: [
      'Hồ sơ và nội dung bạn chọn công khai có thể được người dùng khác xem. Khi gửi yêu cầu kết nối, các thông tin cần thiết được chia sẻ với bên tham gia để trao đổi và hợp tác.',
      'Dữ liệu có thể được cung cấp cho đơn vị hỗ trợ lưu trữ, vận hành hoặc bảo mật trong phạm vi cần thiết, hoặc cho cơ quan có thẩm quyền khi có yêu cầu hợp pháp. Bên tiếp nhận phải sử dụng dữ liệu đúng mục đích, có biện pháp bảo vệ và không chia sẻ lại trái phép.',
      'Doanh nghiệp hoặc đối tác nhận hồ sơ có trách nhiệm riêng đối với việc lưu trữ và xử lý dữ liệu đã nhận. Khi kết thúc nhu cầu hợp tác, các bên cần xem xét xóa hoặc ẩn danh dữ liệu, trừ khi có căn cứ lưu giữ khác. Hãy kiểm tra người nhận, nội dung và quyền hiển thị trước khi chia sẻ.',
    ],
  },
  {
    id: 'luu-tru',
    nav: 'Lưu trữ và bảo mật',
    title: '05. Lưu trữ và bảo mật',
    blocks: [
      'Dữ liệu được lưu trữ trong thời gian cần thiết để cung cấp dịch vụ, quản lý quan hệ hợp tác, xử lý khiếu nại và thực hiện nghĩa vụ pháp lý. Thời gian lưu giữ phụ thuộc loại dữ liệu và mục đích xử lý, không mặc nhiên kéo dài vô thời hạn. Khi không còn cần thiết, dữ liệu được xem xét xóa hoặc ẩn danh theo quy trình áp dụng.',
      'Yêu cầu đóng tài khoản không đồng nghĩa mọi dữ liệu được xóa ngay: một số thông tin có thể cần lưu giữ theo quy định hoặc để xử lý nghĩa vụ còn tồn tại. Dữ liệu đã được chia sẻ cho đối tác có thể cần được yêu cầu xử lý trực tiếp tại bên đó.',
      'Các biện pháp kiểm soát truy cập và bảo vệ hệ thống được sử dụng để hạn chế mất mát, sử dụng sai mục đích hoặc truy cập trái phép. Tuy nhiên, không có phương thức truyền hoặc lưu trữ qua Internet nào bảo đảm an toàn tuyệt đối. Nội dung này không loại trừ trách nhiệm bắt buộc theo pháp luật.',
      'Bạn cần giữ bí mật mật khẩu, không chia sẻ tài khoản, đăng xuất trên thiết bị dùng chung và liên hệ hỗ trợ khi phát hiện dấu hiệu bất thường.',
    ],
  },
  {
    id: 'quyen',
    nav: 'Quyền của bạn',
    title: '06. Quyền của bạn',
    blocks: [
      'Bạn có thể gửi yêu cầu liên quan đến dữ liệu cá nhân của mình, tùy theo quy định và điều kiện áp dụng:',
      {
        list: [
          'Được biết, truy cập và yêu cầu giải thích về việc xử lý dữ liệu cá nhân.',
          'Chỉnh sửa hoặc yêu cầu cập nhật thông tin chưa chính xác.',
          'Rút lại sự đồng ý, phản đối hoặc yêu cầu hạn chế xử lý theo quy định áp dụng.',
          'Yêu cầu xóa dữ liệu hoặc ngừng nhận thông tin giới thiệu không thiết yếu.',
          'Phản ánh, khiếu nại và bảo vệ quyền lợi theo quy định pháp luật.',
        ],
      },
      'Để thực hiện yêu cầu, hãy liên hệ qua địa chỉ ở mục 08, nêu rõ nội dung và phạm vi dữ liệu liên quan. Việc xác minh danh tính có thể cần thiết để ngăn chặn yêu cầu giả mạo. UIT Connect sẽ xem xét, phản hồi theo quy định áp dụng và giải thích nếu yêu cầu không thể được đáp ứng đầy đủ.',
      'Việc rút lại sự đồng ý không làm thay đổi tính hợp pháp của hoạt động xử lý trước đó; một số tính năng có thể không tiếp tục được cung cấp nếu thiếu dữ liệu cần thiết.',
    ],
  },
  {
    id: 'cookie',
    nav: 'Cookie và cập nhật',
    title: '07. Cookie và cập nhật chính sách',
    blocks: [
      'Cookie là tệp dữ liệu nhỏ được lưu trên trình duyệt hoặc thiết bị. Cookie phiên hỗ trợ duy trì hoạt động trong một lần truy cập; cookie lưu lâu hơn có thể ghi nhớ lựa chọn cho những lần truy cập tiếp theo.',
      'Cookie và công nghệ tương tự có thể được sử dụng để duy trì đăng nhập, ghi nhớ tùy chọn, thống kê truy cập và cải thiện nền tảng. Việc sử dụng cookie không thiết yếu cần được thông tin rõ ràng và có cơ sở phù hợp.',
      'Bạn có thể chặn, xóa hoặc quản lý cookie trong cài đặt trình duyệt. Chặn cookie cần thiết có thể khiến chức năng đăng nhập hoặc một số tính năng hoạt động không đầy đủ.',
      '**Liên kết bên ngoài:** Khi truy cập trang web khác từ UIT Connect, dữ liệu của bạn có thể được thu thập theo chính sách riêng của trang đó. Hãy đọc chính sách trước khi cung cấp thông tin; việc đặt liên kết không đồng nghĩa UIT Connect kiểm soát hoạt động của bên thứ ba.',
      '**Cập nhật chính sách:** Nội dung có thể được điều chỉnh khi dịch vụ hoặc yêu cầu pháp lý thay đổi. Phiên bản và thời điểm có hiệu lực sẽ được công bố trên trang này; thay đổi quan trọng sẽ được thông báo qua kênh phù hợp và yêu cầu lại sự đồng ý khi cần.',
    ],
  },
  {
    id: 'lien-he',
    nav: 'Liên hệ',
    title: '08. Liên hệ',
    blocks: [
      'Nếu có thắc mắc hoặc muốn gửi yêu cầu về quyền riêng tư, vui lòng liên hệ đội ngũ UIT Connect:',
      'Email: connect@uit.edu.vn\nĐiện thoại: (028) 372 52002\nĐịa chỉ: Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, Thành phố Hồ Chí Minh.',
      'Khi gửi yêu cầu, vui lòng nêu thông tin tài khoản và nội dung cần hỗ trợ. Không gửi mật khẩu hoặc thông tin nhạy cảm không cần thiết.',
    ],
  },
]

export const TERMS: DocSection[] = [
  {
    id: 'chap-thuan',
    nav: 'Chấp thuận điều khoản',
    title: '01. Chấp thuận và phạm vi áp dụng',
    blocks: [
      'Điều khoản này áp dụng khi bạn truy cập hoặc sử dụng UIT Connect - nền tảng kết nối doanh nghiệp với sinh viên Trường Đại học Công nghệ Thông tin, ĐHQG-HCM. “Bạn” bao gồm khách truy cập, sinh viên và người đại diện doanh nghiệp.',
      'Bằng việc xác nhận đồng ý khi đăng ký, bạn chấp thuận các điều khoản này. Nếu không đồng ý, vui lòng không tạo tài khoản hoặc sử dụng các tính năng yêu cầu chấp thuận. Người đại diện doanh nghiệp phải có thẩm quyền thực hiện hoạt động trên nền tảng.',
    ],
  },
  {
    id: 'tai-khoan',
    nav: 'Tài khoản và bảo mật',
    title: '02. Tài khoản và bảo mật',
    blocks: [
      'Bạn cần cung cấp thông tin chính xác, đầy đủ và cập nhật khi đăng ký. Một số vai trò hoặc tính năng có thể yêu cầu xác minh danh tính, tư cách sinh viên hoặc thông tin doanh nghiệp trước khi được sử dụng.',
      {
        list: [
          'Bảo mật mật khẩu và thông tin xác thực; không cho mượn hoặc mua bán tài khoản.',
          'Chịu trách nhiệm về hoạt động do bạn thực hiện hoặc cho phép trên tài khoản.',
          'Thông báo ngay cho đội ngũ hỗ trợ khi phát hiện truy cập trái phép.',
          'Không mạo danh cá nhân, tổ chức hoặc khai báo sai vai trò tham gia.',
        ],
      },
    ],
  },
  {
    id: 'quy-tac',
    nav: 'Quy tắc sử dụng',
    title: '03. Quy tắc sử dụng nền tảng',
    blocks: [
      'UIT Connect hướng đến môi trường trao đổi chuyên nghiệp, trung thực và tôn trọng. Bạn chỉ được sử dụng nền tảng cho các mục đích hợp pháp, phù hợp với hoạt động giới thiệu sản phẩm, chia sẻ bài toán và kết nối hợp tác.',
      'Không đăng nội dung trái pháp luật, quấy rối, phân biệt đối xử, lừa đảo hoặc spam; không phát tán mã độc, can thiệp hệ thống, thu thập dữ liệu trái phép hay tìm cách vượt qua biện pháp bảo mật. Không công bố bí mật kinh doanh hoặc dữ liệu của người khác khi chưa được phép.',
    ],
  },
  {
    id: 'noi-dung-ban-quyen', // trước là "noi-dung": trùng id của khung nội dung chính (link "Bỏ qua tới nội dung chính")
    nav: 'Nội dung và bản quyền',
    title: '04. Nội dung và sở hữu trí tuệ',
    blocks: [
      'Bạn giữ quyền đối với bài toán, sản phẩm, hình ảnh và tài liệu do mình đăng tải, đồng thời bảo đảm có quyền sử dụng và chia sẻ các nội dung đó. Việc đăng lên UIT Connect không tự động chuyển giao quyền sở hữu cho nền tảng hoặc người dùng khác.',
      'Bạn cho phép UIT Connect lưu trữ, hiển thị và xử lý nội dung trong phạm vi cần thiết để vận hành dịch vụ, theo lựa chọn hiển thị của bạn. Không sao chép hoặc khai thác sản phẩm của người khác nếu chưa được phép. Logo, giao diện và tài sản riêng của nền tảng được bảo vệ theo quy định áp dụng.',
      'Không tự ý sao chép, sửa đổi, phân phối, bán hoặc sử dụng tài sản của nền tảng ngoài phạm vi được cho phép, trừ trường hợp pháp luật quy định khác. Nếu phát hiện nội dung có dấu hiệu xâm phạm quyền sở hữu trí tuệ, hãy gửi thông tin và tài liệu chứng minh đến đội ngũ hỗ trợ để được xem xét.',
    ],
  },
  {
    id: 'ket-noi',
    nav: 'Kết nối và hợp tác',
    title: '05. Kết nối giữa sinh viên và doanh nghiệp',
    blocks: [
      'UIT Connect hỗ trợ giới thiệu và trao đổi cơ hội hợp tác; không mặc nhiên là bên tham gia hợp đồng giữa các thành viên. Thông tin hồ sơ, bài toán và sản phẩm cần được các bên tự kiểm tra trước khi đưa ra quyết định.',
      'Trước khi bắt đầu dự án, các bên nên thống nhất bằng văn bản về phạm vi công việc, tiến độ, chi phí, bảo mật, tiêu chí nghiệm thu và quyền sở hữu kết quả. Mọi khoản thanh toán, chuyển giao tài sản hoặc cam kết ngoài nền tảng do các bên trực tiếp thỏa thuận và chịu trách nhiệm.',
    ],
  },
  {
    id: 'rieng-tu',
    nav: 'Quyền riêng tư',
    title: '06. Dữ liệu cá nhân và quyền riêng tư',
    blocks: [
      'Việc thu thập và xử lý dữ liệu cá nhân được mô tả trong Chính sách quyền riêng tư của UIT Connect. Vui lòng xem chính sách này để hiểu loại dữ liệu được xử lý, mục đích sử dụng và cách thực hiện các quyền liên quan.',
      'Chỉ chia sẻ thông tin cần thiết cho hoạt động kết nối và kiểm tra quyền hiển thị trước khi đăng. Nếu tiếp nhận dữ liệu cá nhân của người dùng khác, bạn phải sử dụng đúng mục đích, bảo vệ dữ liệu và không chia sẻ lại trái phép.',
      'Doanh nghiệp và đối tác không được thu thập hồ sơ vượt phạm vi cần thiết hoặc sử dụng thông tin liên hệ cho mục đích không liên quan khi chưa có căn cứ phù hợp. Khi không còn nhu cầu, cần xem xét xóa hoặc ẩn danh dữ liệu, trừ trường hợp có nghĩa vụ lưu giữ theo pháp luật hoặc thỏa thuận hợp lệ.',
    ],
  },
  {
    id: 'trach-nhiem',
    nav: 'Phạm vi trách nhiệm',
    title: '07. Dịch vụ và phạm vi trách nhiệm',
    blocks: [
      'UIT Connect nỗ lực duy trì dịch vụ ổn định nhưng có thể gián đoạn để bảo trì hoặc do sự cố ngoài khả năng kiểm soát. Nền tảng được cung cấp theo tình trạng và khả năng sẵn có; không bảo đảm hoạt động liên tục, không có lỗi hoặc tương thích với mọi thiết bị.',
      'UIT Connect không bảo đảm mọi thông tin do người dùng cung cấp đều chính xác, cũng không cam kết kết quả tuyển chọn, chất lượng sản phẩm hay thành công của một dự án. Các bên cần tự kiểm tra thông tin, năng lực và điều kiện hợp tác trước khi đưa ra quyết định.',
      'Trong phạm vi pháp luật cho phép, UIT Connect không chịu trách nhiệm cho thiệt hại phát sinh chỉ từ hành vi của người dùng hoặc thỏa thuận riêng giữa các bên. Nội dung này không loại trừ trách nhiệm bắt buộc theo pháp luật hoặc các quyền hợp pháp không thể bị hạn chế của bạn.',
      'Liên kết đến website, sản phẩm hoặc dịch vụ của bên thứ ba được cung cấp để thuận tiện tham khảo, không đồng nghĩa xác nhận hay bảo đảm về nội dung hoặc mức độ an toàn. Bạn cần xem điều khoản và chính sách riêng của bên đó trước khi truy cập, giao dịch hoặc cung cấp dữ liệu.',
    ],
  },
  {
    id: 'cham-dut',
    nav: 'Tạm ngừng và chấm dứt',
    title: '08. Tạm ngừng hoặc chấm dứt sử dụng',
    blocks: [
      'Nội dung vi phạm có thể bị hạn chế hiển thị hoặc gỡ bỏ; tài khoản có thể bị tạm ngừng hoặc chấm dứt khi vi phạm điều khoản, gây rủi ro bảo mật hoặc theo yêu cầu hợp pháp. UIT Connect sẽ thông báo lý do và cách phản hồi khi phù hợp, trừ trường hợp cần xử lý khẩn cấp hoặc pháp luật không cho phép.',
      'Bạn có thể ngừng sử dụng dịch vụ hoặc gửi yêu cầu đóng tài khoản qua kênh hỗ trợ. Việc chấm dứt tài khoản không xóa các nghĩa vụ đã phát sinh giữa các bên; dữ liệu liên quan được xử lý theo Chính sách quyền riêng tư và quy định áp dụng.',
    ],
  },
  {
    id: 'tranh-chap',
    nav: 'Thay đổi và tranh chấp',
    title: '09. Cập nhật điều khoản và giải quyết tranh chấp',
    blocks: [
      'Điều khoản có thể được cập nhật để phản ánh thay đổi của dịch vụ hoặc yêu cầu pháp lý. Phiên bản mới, ngày hiệu lực và thay đổi quan trọng sẽ được công bố hoặc thông báo qua kênh phù hợp. Bạn nên kiểm tra nội dung cập nhật khi sử dụng nền tảng; sự chấp thuận lại sẽ được yêu cầu khi cần theo quy định.',
      'Các điều khoản được giải thích theo pháp luật Việt Nam. Khi có phản ánh hoặc tranh chấp, hãy liên hệ đội ngũ hỗ trợ để ưu tiên trao đổi và thương lượng thiện chí. Nếu không đạt được thỏa thuận, các bên có quyền yêu cầu cơ quan có thẩm quyền giải quyết theo pháp luật.',
      'Nếu một phần điều khoản không có hiệu lực, các phần còn lại vẫn được áp dụng trong phạm vi phù hợp với pháp luật. Việc chưa thực hiện một quyền không có nghĩa là từ bỏ quyền đó.',
      'Thỏa thuận riêng được ký hợp lệ giữa các bên được ưu tiên đối với nội dung thuộc phạm vi thỏa thuận đó, nếu không trái quy định bắt buộc. Đối với vấn đề chưa được quy định riêng, Điều khoản dịch vụ và Chính sách quyền riêng tư được áp dụng trong phạm vi liên quan.',
    ],
  },
  {
    id: 'lien-he',
    nav: 'Liên hệ',
    title: '10. Liên hệ và yêu cầu hỗ trợ',
    blocks: [
      'Nếu có câu hỏi về điều khoản, muốn báo cáo vi phạm hoặc phản hồi về việc xử lý tài khoản, vui lòng liên hệ đội ngũ UIT Connect:',
      'Email: connect@uit.edu.vn\nĐiện thoại: (028) 372 52002\nĐịa chỉ: Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, Thành phố Hồ Chí Minh.',
      'Khi gửi yêu cầu, hãy nêu thông tin tài khoản, nội dung cần hỗ trợ và tài liệu liên quan nếu có. Không gửi mật khẩu hoặc dữ liệu nhạy cảm không cần thiết.',
    ],
  },
]

const MODERATION: Block[] = [
  'Để giữ nền tảng minh bạch và đáng tin cậy, nội dung đăng tải có thể được kiểm duyệt trước hoặc sau khi hiển thị. Không được phép:',
  {
    list: [
      'Thông tin sai sự thật, mạo danh cá nhân hoặc tổ chức.',
      'Nội dung vi phạm pháp luật, bản quyền hoặc thuần phong mỹ tục.',
      'Spam, quảng cáo không liên quan, thu thập dữ liệu trái phép.',
      'Tiết lộ thông tin mật hoặc dữ liệu cá nhân của người khác khi chưa được đồng ý.',
    ],
  },
  'Hình thức xử lý: nội dung vi phạm có thể bị yêu cầu chỉnh sửa, ẩn hoặc gỡ bỏ. Tài khoản vi phạm nghiêm trọng hoặc nhiều lần có thể bị hạn chế hoặc khóa. Bạn có quyền phản hồi, khiếu nại nếu cho rằng quyết định chưa phù hợp.',
]

const MANAGE_CONNECTIONS: Block[] = [
  'Quản lý kết nối giúp bạn theo dõi toàn bộ các kết nối đã và đang có trên nền tảng:',
  {
    list: [
      'Xem yêu cầu kết nối đã gửi, đã nhận và trạng thái xử lý (chờ phản hồi, chấp nhận, từ chối).',
      'Chấp nhận hoặc từ chối lời mời kết nối.',
      'Theo dõi tiến trình hoạt động của các kết nối đang triển khai.',
      'Xem lại lịch sử trao đổi và các bài toán đã tham gia.',
      'Hủy kết nối khi cần thiết.',
    ],
  },
]

export const STUDENT_GUIDE: DocSection[] = [
  {
    id: 'ho-so',
    nav: 'Bắt đầu & Hoàn thiện hồ sơ',
    title: '01. Bắt đầu & Hoàn thiện hồ sơ',
    blocks: [
      'Hồ sơ năng lực giới thiệu bạn với doanh nghiệp: kỹ năng, thành tích, kinh nghiệm và các sản phẩm đã đăng. Hồ sơ càng đầy đủ, bạn càng dễ được doanh nghiệp và các nhóm khác chú ý.',
      {
        steps: [
          ['Mở trang Chỉnh sửa hồ sơ', 'Vào Hồ sơ sinh viên, chọn Chỉnh sửa hồ sơ.'],
          [
            'Cập nhật ảnh đại diện và thông tin cơ bản',
            'Bấm biểu tượng bút chì để đổi ảnh. Nhập Họ và tên, Mô tả ngắn, Email, Số điện thoại.',
          ],
          [
            'Liên kết tài khoản cá nhân',
            'Điền link Github và Portfolio (nếu có) để doanh nghiệp xem các sản phẩm của bạn.',
          ],
          ['Viết phần Giới thiệu', 'Tóm tắt định hướng nghiên cứu và phát triển ứng dụng của bạn.'],
          [
            'Khai báo kỹ năng',
            'Bấm Thêm thẻ để thêm Ngôn ngữ lập trình, Công nghệ & kỹ thuật, Ngoại ngữ. Bấm × để xóa thẻ.',
          ],
          [
            'Thêm thành tích và kinh nghiệm',
            'Bấm Thêm thành tích để nhập giải thưởng, học bổng. Bấm Thêm hoạt động mới để nhập thực tập, CLB, nghiên cứu kèm thời gian và mô tả ngắn.',
          ],
          ['Lưu thông tin', 'Bấm Lưu thông tin để hoàn tất, hoặc Hủy để bỏ thay đổi.'],
        ],
      },
    ],
  },
  {
    id: 'dang-tai',
    nav: 'Đăng tải sản phẩm',
    title: '02. Đăng tải sản phẩm',
    blocks: [
      'Sản phẩm là cách tốt nhất để chứng minh năng lực thực tế của bạn. Bạn có thể chỉnh sửa, ẩn hoặc xóa sản phẩm đã đăng bất cứ lúc nào.',
      {
        steps: [
          [
            'Mở form đăng tải',
            'Vào trang Sản phẩm sinh viên hoặc Hồ sơ sinh viên, chọn nút Thêm sản phẩm mới.',
          ],
          ['Chọn loại nội dung', 'Chọn một trong ba loại: Dự án / Đồ án (Project), Sản phẩm hoàn thiện (Product) hoặc Bài báo khoa học (Paper).'],
          ['Tải tệp đính kèm', 'Kéo thả hoặc chọn tệp JPG, PNG, PDF (tối đa 10 MB mỗi tệp).'],
          [
            'Điền thông tin chung',
            'Nhập Tiêu đề, Mô tả sản phẩm và Kết quả nổi bật. Khi bạn nhập xong mô tả hoặc đính kèm tệp PDF, trợ lý UCAI tự viết Mô tả tóm tắt; xem lại và chỉnh sửa nếu cần.',
          ],
          [
            'Điền phân loại',
            'Chọn Lĩnh vực và Công nghệ sử dụng (bắt buộc). Có thể bổ sung Link demo/GitHub/bài báo và Giảng viên hướng dẫn (tùy chọn).',
          ],
          [
            'Chọn nhóm thực hiện',
            'Mặc định là Cá nhân: sản phẩm đứng tên riêng bạn. Nếu là Trưởng nhóm, bạn có thể chọn nhóm của mình để mọi thành viên cùng đứng tên. Không đổi được sau khi đăng.',
          ],
          [
            'Đăng tải',
            'Bấm Đăng tải. Sản phẩm chuyển sang trạng thái Chờ duyệt và chỉ hiển thị công khai khi được giảng viên duyệt.',
          ],
        ],
      },
      'Bạn có thể quản lý, theo dõi và kiểm tra các sản phẩm đăng tải của mình thông qua trang Quản lý bài đăng.',
    ],
  },
  {
    id: 'ung-tuyen',
    nav: 'Tạo kết nối',
    title: '03. Tạo kết nối',
    blocks: [
      'Kết nối là cách sinh viên và doanh nghiệp tìm đến nhau thông qua các bài toán thực tế được đăng trên UIT Connect.',
      {
        steps: [
          [
            'Duyệt danh sách bài toán',
            'Vào trang Bài toán doanh nghiệp, tìm theo tên bài toán hoặc tên doanh nghiệp, lọc theo lĩnh vực, công nghệ hoặc trạng thái (đang mở, đã kết nối, đã hết hạn).',
          ],
          ['Đọc kỹ thông tin bài toán', 'Xem mô tả, yêu cầu, quyền lợi và thời gian thực hiện.'],
          [
            'Gửi yêu cầu kết nối',
            'Bấm Tạo kết nối bài toán, chọn kết nối cá nhân hoặc theo nhóm (Trưởng nhóm đại diện nhóm).',
          ],
          [
            'Theo dõi kết quả',
            'Xem trạng thái yêu cầu và phản hồi từ doanh nghiệp trong Tiến trình kết nối và mục Thông báo.',
          ],
        ],
      },
    ],
  },
  { id: 'quan-ly-ket-noi', nav: 'Quản lý kết nối', title: '04. Quản lý kết nối', blocks: MANAGE_CONNECTIONS },
  {
    id: 'nhom',
    nav: 'Nhóm & Quản lý nhóm',
    title: '05. Nhóm & Quản lý nhóm',
    blocks: [
      'Nhóm giúp ghi nhận những người cùng thực hiện một sản phẩm trên UIT Connect:',
      {
        list: [
          'Ghi nhận thành viên để đóng góp của mỗi người được hiển thị đúng trên hồ sơ cá nhân.',
          'Mời thành viên bằng cách gửi lời mời đến người dùng khác trên nền tảng. Họ chỉ chính thức vào nhóm sau khi chấp nhận lời mời.',
          'Đăng sản phẩm của nhóm dưới tên chung, để sản phẩm xuất hiện trên hồ sơ của tất cả thành viên.',
        ],
      },
    ],
  },
  { id: 'kiem-duyet', nav: 'Quy định kiểm duyệt', title: '06. Quy định kiểm duyệt', blocks: MODERATION },
]

export const COMPANY_GUIDE: DocSection[] = [
  {
    id: 'ho-so',
    nav: 'Bắt đầu & Hoàn thiện hồ sơ',
    title: '01. Bắt đầu & Hoàn thiện hồ sơ',
    blocks: [
      'Hồ sơ doanh nghiệp giúp sinh viên và giảng viên hiểu rõ về đơn vị của bạn, từ đó dễ thu hút nhóm sinh viên phù hợp với bài toán.',
      {
        steps: [
          ['Mở trang Thông tin tài khoản', 'Vào Hồ sơ doanh nghiệp, chọn Chỉnh sửa hồ sơ.'],
          [
            'Cập nhật logo và thông tin doanh nghiệp',
            'Bấm biểu tượng bút chì để đổi logo. Nhập Tên doanh nghiệp và Mô tả ngắn.',
          ],
          ['Thêm thông tin liên hệ', 'Điền Email doanh nghiệp, Số điện thoại và Website.'],
          [
            'Viết phần Giới thiệu',
            'Giới thiệu quy mô, lĩnh vực hoạt động và định hướng hợp tác với sinh viên.',
          ],
          [
            'Cập nhật đại diện kết nối',
            'Nhập tên, email, số điện thoại và trang web của người phụ trách làm đầu mối trao đổi với sinh viên.',
          ],
          ['Lưu thông tin', 'Bấm Lưu thông tin để hoàn tất, hoặc Hủy để bỏ thay đổi.'],
        ],
      },
    ],
  },
  {
    id: 'dang-tai',
    nav: 'Đăng tải bài toán',
    title: '02. Đăng tải bài toán',
    blocks: [
      {
        steps: [
          [
            'Mở form đăng tải',
            'Vào trang Bài toán doanh nghiệp hoặc Hồ sơ doanh nghiệp, chọn nút Thêm bài toán mới.',
          ],
          ['Tải tệp đính kèm', 'Kéo thả hoặc chọn tệp JPG, PNG, PDF (tối đa 10 MB mỗi tệp).'],
          [
            'Điền thông tin chung',
            'Nhập Tiêu đề bài toán và Mô tả yêu cầu bài toán. Khi bạn nhập xong mô tả hoặc đính kèm tệp PDF, trợ lý UCAI tự viết Mô tả tóm tắt; xem lại và chỉnh sửa nếu cần.',
          ],
          [
            'Điền phân loại và yêu cầu',
            'Chọn Lĩnh vực, Kỹ năng mong muốn, Hình thức hợp tác và Thời hạn (bắt buộc). Nhập Quyền lợi khi hợp tác và Quy mô nhóm mong muốn.',
          ],
          [
            'Đăng tải',
            'Bấm Đăng tải. Bài toán chuyển sang trạng thái Chờ duyệt và chỉ hiển thị công khai khi được giảng viên duyệt.',
          ],
          ['Quản lý bài đăng', 'Theo dõi trạng thái và chỉnh sửa bài đăng tại trang Quản lý bài đăng.'],
        ],
      },
    ],
  },
  {
    id: 'ket-noi',
    nav: 'Kết nối sản phẩm',
    title: '03. Tạo kết nối',
    blocks: [
      'Kết nối là cách doanh nghiệp và sinh viên tìm đến nhau thông qua các bài toán thực tế và sản phẩm được đăng trên UIT Connect.',
      {
        steps: [
          [
            'Duyệt danh sách sản phẩm',
            'Vào trang Sản phẩm sinh viên, tìm theo tên sản phẩm, tên nhóm hoặc tên sinh viên, lọc theo lĩnh vực, công nghệ hoặc phân loại (dự án, sản phẩm, bài báo).',
          ],
          [
            'Đọc kỹ thông tin sản phẩm',
            'Xem mô tả, công nghệ sử dụng, thành viên nhóm và hồ sơ của sinh viên.',
          ],
          ['Gửi yêu cầu kết nối', 'Bấm Tạo kết nối sản phẩm để gửi yêu cầu tới nhóm hoặc sinh viên sở hữu sản phẩm.'],
          [
            'Theo dõi kết quả',
            'Xem trạng thái yêu cầu và phản hồi từ sinh viên trong Tiến trình kết nối và mục Thông báo.',
          ],
        ],
      },
    ],
  },
  { id: 'quan-ly-ket-noi', nav: 'Quản lý kết nối', title: '04. Quản lý kết nối', blocks: MANAGE_CONNECTIONS },
  { id: 'kiem-duyet', nav: 'Quy định kiểm duyệt', title: '05. Quy định kiểm duyệt', blocks: MODERATION },
]

export interface Faq {
  question: string
  answer: string
}

const FAQ_COMMON: Faq[] = [
  {
    question: 'Quyền sở hữu trí tuệ (IP) đối với sản phẩm sinh viên được bảo vệ như thế nào?',
    answer:
      'Toàn bộ bản quyền giải pháp ban đầu thuộc về sinh viên và nhóm tác giả. Khi hợp tác với doanh nghiệp, hai bên sẽ ký kết thỏa thuận NDA và phân định phạm vi bản quyền sở hữu trí tuệ trước khi triển khai chính thức theo khung pháp lý chuẩn của Nhà trường.',
  },
  {
    question: 'Sinh viên làm thế nào để được hỗ trợ trang thiết bị và kinh phí tại UIT MakerSpace?',
    answer:
      'Trưởng nhóm gửi đề xuất kèm kế hoạch sử dụng thiết bị qua email connect@uit.edu.vn; nhà trường phản hồi trong 5 ngày làm việc.',
  },
  {
    question: 'Bài đăng của sinh viên mất bao lâu để được kiểm duyệt?',
    answer:
      'Giảng viên duyệt bài trong tối đa 7 ngày. Bài bị từ chối sẽ kèm lý do để bạn chỉnh sửa và gửi lại.',
  },
  {
    question: 'Làm thế nào nếu gặp khó khăn trong quá trình trao đổi với doanh nghiệp?',
    answer:
      'Liên hệ đội ngũ UIT Connect qua connect@uit.edu.vn. Trường hợp cần dừng hợp tác, sử dụng chức năng Hủy kết nối kèm biên bản thỏa thuận.',
  },
]

export const STUDENT_FAQ: Faq[] = [
  {
    question: 'Sinh viên có thể tham gia nhiều bài toán/đề tài cùng lúc không?',
    answer:
      'Sinh viên có thể gửi đề xuất cho nhiều bài toán (mỗi bài toán một yêu cầu đang chờ), nhưng mỗi lúc chỉ thực hiện 1 kết nối để đảm bảo tiến độ và chất lượng cam kết với doanh nghiệp.',
  },
  ...FAQ_COMMON,
]

export const COMPANY_FAQ: Faq[] = [
  {
    question: 'Doanh nghiệp có thể kết nối với nhiều sinh viên / nhóm sinh viên cùng lúc không?',
    answer:
      'Có. Một bài toán nhận được nhiều đề xuất nhưng mỗi lúc chỉ có một kết nối đang thực hiện; doanh nghiệp làm việc với nhiều nhóm cùng lúc qua các bài toán hoặc sản phẩm khác nhau. Mỗi kết nối có tiến trình và đánh giá riêng.',
  },
  ...FAQ_COMMON,
]
