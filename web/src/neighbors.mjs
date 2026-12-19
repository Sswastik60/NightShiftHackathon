// Coordinates refer to the original 1536 × 1024 illustration.
// Each tuple contains the hit area, the portrait center, and the ink outline.
export const neighbors = [
  {
    role: "The commuter", suite: "token-bucket",
    clue: "My pass refilled just in time.",
    box: [15, 767, 100, 193], portrait: [70, 796],
    outline: "M58 805 Q50 787 65 778 Q79 770 85 789 L78 805 92 819 97 838 87 841 81 858 94 937 108 940 99 952 83 954 57 905 45 937 57 950 36 950 24 943 40 912 50 864 29 857 Q18 826 34 809Z",
  },
  {
    role: "The café regular", suite: "invoice-tax",
    clue: "Why didn’t my discount lower the tax?",
    box: [125, 795, 92, 144], portrait: [163, 823],
    outline: "M146 833 Q138 809 152 806 Q175 798 176 823 L172 833 186 838 183 854 174 858 198 877 205 912 194 915 189 899 181 924 192 930 171 931 162 899 143 882 138 859Z",
  },
  {
    role: "The barista", suite: "batch-order",
    clue: "The last coffee came out first.",
    box: [228, 753, 83, 181], portrait: [276, 785],
    outline: "M261 795 Q251 768 270 766 Q289 763 290 787 L287 794 Q305 798 308 822 L300 834 302 887 294 890 299 919 304 924 282 925 276 896 272 925 261 925 258 887 250 887 254 839 242 827 243 810Z",
  },
  {
    role: "The dog walker", suite: "port-probe",
    clue: "Two leashes, only one hook.",
    box: [310, 787, 126, 177], portrait: [348, 811],
    outline: "M331 822 Q316 801 338 795 Q358 786 364 813 L360 821 Q378 832 383 865 L375 873 384 942 371 956 358 956 343 917 325 944 332 951 319 955 309 946 324 907 320 884 310 872 319 838Z",
  },
  {
    role: "The developer", suite: "port-probe",
    clue: "Two servers, both on port 45123.",
    box: [438, 745, 83, 121], portrait: [481, 775],
    outline: "M456 797 Q452 773 468 759 Q484 747 493 767 L492 781 508 782 503 804 497 838 504 850 481 851 476 829 Q454 828 456 812Z",
  },
  {
    role: "The runner", suite: "event-buffer",
    clue: "The clock stopped before I did.",
    box: [507, 768, 109, 196], portrait: [572, 800],
    outline: "M557 802 Q552 782 569 780 Q587 774 587 801 L579 814 584 833 596 836 591 849 576 847 577 875 584 897 594 934 608 940 602 951 582 956 562 905 555 891 542 901 516 914 514 931 502 926 504 904 532 884 542 852 533 842 537 826Z",
  },
  {
    role: "The clinic doctor", suite: "cache-store",
    clue: "Two patients shared one chart. I split it.",
    box: [647, 769, 71, 173], portrait: [682, 803],
    outline: "M669 810 Q659 793 673 784 Q690 776 696 794 L694 809 707 825 708 846 704 860 707 888 698 889 699 927 703 932 686 933 681 911 680 933 665 932 667 922 666 890 659 888 661 860 656 838 662 818Z",
  },
  {
    role: "The courier", suite: "batch-order",
    clue: "Parcel three beat parcel one.",
    box: [733, 768, 110, 196], portrait: [794, 801],
    outline: "M778 805 Q770 786 790 780 L808 783 800 790 805 802 797 815 810 826 836 827 835 860 815 861 823 932 835 938 834 948 815 955 791 896 769 934 782 953 758 951 744 933 770 897 774 866 756 866 753 828 764 810Z",
  },
  {
    role: "The reader", suite: "event-buffer",
    clue: "The paper went to print too soon.",
    box: [881, 804, 134, 151], portrait: [922, 838],
    outline: "M903 848 Q896 824 912 818 Q928 810 938 827 L933 844 943 851 962 854 960 873 973 890 988 898 983 909 970 909 954 891 939 929 951 938 943 945 922 941 926 891 898 887 893 865Z",
  },
  {
    role: "The bookseller", suite: "batch-order",
    clue: "Volume two arrived before volume one.",
    box: [1036, 766, 87, 165], portrait: [1085, 798],
    outline: "M1067 803 Q1058 786 1074 779 Q1094 769 1099 790 L1094 802 1099 814 1111 808 1115 818 1094 831 1083 832 1084 907 1090 914 1070 919 1066 905 1061 917 1048 917 1046 848 1053 812Z",
  },
  {
    role: "The cyclist", suite: "token-bucket",
    clue: "Every light turned green in time.",
    box: [1124, 791, 151, 228], portrait: [1216, 826],
    outline: "M1193 825 Q1196 798 1226 803 L1240 813 1234 832 1224 840 1240 859 1267 887 1282 892 1276 904 1257 899 1225 883 1211 895 1241 909 1246 923 1219 965 1230 981 1218 986 1197 973 1211 934 1180 922 1175 897 1161 890 1164 861Z",
  },
  {
    role: "The florist", suite: "port-probe",
    clue: "Two vendors booked the same stall.",
    box: [1275, 772, 92, 161], portrait: [1297, 807],
    outline: "M1276 815 Q1269 796 1287 786 Q1306 778 1312 800 L1309 815 1316 828 1341 833 1332 845 1307 847 1310 891 1295 894 1298 913 1279 913 1274 887 1270 839Z",
  },
  {
    role: "The taco chef", suite: "invoice-tax",
    clue: "I added tax before the discount.",
    box: [1367, 775, 68, 88], portrait: [1403, 805],
    outline: "M1373 835 1380 817 1391 813 Q1388 796 1391 791 Q1407 783 1415 793 L1412 812 1425 828 1423 837Z",
  },
  {
    role: "The shopper", suite: "event-buffer",
    clue: "The alert arrived before my order.",
    box: [1436, 757, 99, 204], portrait: [1482, 791],
    outline: "M1465 799 Q1450 792 1458 776 Q1463 765 1481 772 Q1500 778 1497 799 L1490 805 1502 844 1500 866 1519 936 1530 941 1524 949 1506 949 1482 909 1454 935 1464 945 1455 949 1436 935 1463 895 1444 890 1451 852 1463 847Z",
  },
];

// The illustrated clues belong to the recorded showcase only. For an imported
// report, distribute its own results along the block, including filtered runs.
export function populateStreet(report, isExample) {
  return neighbors.map((person, index) => {
    if (isExample) {
      return { ...person, test: report.tests.find(test => test.name === person.suite) };
    }
    const test = report.tests[index % report.tests.length];
    const [passed, total] = test.initial;
    return { ...person, test, clue: test.name + " passed " + passed + " of " + total + " initial runs." };
  });
}
