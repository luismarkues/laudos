/*
 * To change this license header, choose License Headers in Project Properties.
 * To change this template file, choose Tools | Templates
 * and open the template in the editor.
 */
package formularios;

/**
 *
 * @author Usuário
 */
import static formularios.TelaInicial.diretorio;
import javax.swing.table.DefaultTableModel;
import model.bean.ModItem;
import model.DAO.ModItemDAO;
import funcao.funcao;
import java.awt.event.KeyEvent;
import java.sql.SQLException;
import java.text.ParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;
import javax.swing.JOptionPane;
import javax.swing.table.JTableHeader;
import javax.swing.table.TableColumnModel;
import javax.swing.JScrollPane;
import javax.swing.JTextPane;
import javax.swing.text.BadLocationException;
import javax.swing.text.SimpleAttributeSet;
import javax.swing.text.StyleConstants;
import javax.swing.text.StyledDocument;

public class FModItem extends javax.swing.JDialog {

    private final String[][] matriz = new String[][]{
        {"", ""},
        {"artigo perito", "artigoperito"},
        {"cargo", "cargoperito"},
        {"cidade da placa", "vcidade"},
        {"cnh", "vcnh"},
        {"condutor do  veículo", "vcondutor"},
        {"cor do veículo", "vcor"},
        {"Data de atendimento - Por extenso", "dtatendimentodt"},
        {"Data de atendimento", "dtatendimento"},
        {"Data de termino do Laudo - Por extenso", "dtfinalizacaodt"},
        {"Data de termino do Laudo ", "dtfinalizacao"},
        {"Data do documento - Por extenso", "dtdocumentodt"},
        {"Data do documento", "dtdocumento"},
        {"Data recebimento no IC - Por extenso", "dtrecebimentodt"},
        {"Data recebimento no IC ", "dtrecebimento"},
        {"Delegacia laudo", "deleglaudo"},
        {"Delegacia requisitante", "delegrequistante"},
        {"Delegacia requisitante", "delegrequistante"},
        {"Delegado", "delegado"},
        {"descricao do veículo", "vdescricao"},
        {"Endereco", "endereco"},
        {"estado da placa", "vestado"},
        {"matricula", "matricula"},
        {"Nome Perito", "perito"},
        {"Num documento", "numdocumento"},
        {"Num. procedimento", "numprocedimento"},
        {"numero da demanda", "demanda"},
        {"observação sobre o veiculo", "vobservacao"},
        {"observação", "observacao"},
        {"placa do veículo", "vplaca"},
        {"proprietário veículo", "vproprietario"},
        {"Tipo de damanda", "tipodemanda"},
        {"Tipo de documento", "documento"},
        {"Tipo de procedimento", "procedimento"},
        {"Tipo de veículo", "vtipo"},
        {"Valor final", "valorfinal"},
        {"Valor total da depreciação", "depreciacaototal"},
        {"Valor total", "valortotal"}};
    static String texto;
    //static boolean f2 = true;
    static String coditem = "";

    public static String getTexto() {
        return texto;
    }

    public class Item {

        private int codigo;
        private String texto;

        public Item(int codigo, String nome) {
            this.codigo = codigo;
            this.texto = nome;
        }

        public int getCodigo() {
            return codigo;
        }

        public String getNome() {
            return texto;
        }

        @Override
        public String toString() {
            return "(" + codigo + ", " + texto + ")";
        }
    }

    public static void setTexto(String texto) {
        FModItem.texto = texto;
    }

    private int Ordem;

    public int getOrdem() {
        return Ordem;
    }

    public void setOrdem(int Ordem) {
        this.Ordem = Ordem;
    }

    public FModItem(java.awt.Frame parent, boolean modal) {
        super(parent, modal);
        initComponents();
        setLocationRelativeTo(null);
        EdItem.setText("");
        lertabela();
        this.setTitle(TelaInicial.textoradio);
        inicio();
        JTableHeader header = tabitem.getTableHeader();
        TableColumnModel modeloDaColuna = tabitem.getColumnModel();
        modeloDaColuna.getColumn(0).setMaxWidth(1200);
        modeloDaColuna.getColumn(1).setMaxWidth(1);
        JTextPane textPane = new JTextPane();
        textPane.setPreferredSize(new java.awt.Dimension(400, 300));
        // Define o estilo com recuo na primeira linha
        SimpleAttributeSet indentAttributeSet = new SimpleAttributeSet();
        StyleConstants.setFirstLineIndent(indentAttributeSet, 30); // 20 pontos de recuo

        // Texto de exemplo com v�rios par�grafos
        // Aplica o estilo a cada par�grafo
        StyledDocument doc = EdItem.getStyledDocument();
        int length = doc.getLength();
        for (int start = 0; start < length;) {
            int end = doc.getParagraphElement(start).getEndOffset();
            doc.setParagraphAttributes(start, end - start, indentAttributeSet, false);
            start = end;
        }
        EdItem.add(new JScrollPane(textPane));
    }

    @SuppressWarnings("unchecked")
    // <editor-fold defaultstate="collapsed" desc="Generated Code">//GEN-BEGIN:initComponents
    private void initComponents() {

        jScrollPane1 = new javax.swing.JScrollPane();
        tabitem = new javax.swing.JTable();
        btinserir = new javax.swing.JButton();
        btnovo = new javax.swing.JButton();
        opcao = new javax.swing.JComboBox<>();
        BtInserir = new javax.swing.JButton();
        BtExcluir = new javax.swing.JButton();
        EdBusca = new javax.swing.JTextField();
        jScrollPane3 = new javax.swing.JScrollPane();
        EdItem = new javax.swing.JTextPane();
        jLabel1 = new javax.swing.JLabel();
        btdiretorio1 = new javax.swing.JButton();

        setDefaultCloseOperation(javax.swing.WindowConstants.DISPOSE_ON_CLOSE);

        tabitem.setModel(new javax.swing.table.DefaultTableModel(
            new Object [][] {
                {null, null},
                {null, null},
                {null, null},
                {null, null}
            },
            new String [] {
                "Descrição", "Item"
            }
        ) {
            boolean[] canEdit = new boolean [] {
                false, false
            };

            public boolean isCellEditable(int rowIndex, int columnIndex) {
                return canEdit [columnIndex];
            }
        });
        tabitem.setEditingColumn(0);
        tabitem.setEditingRow(0);
        tabitem.setRowHeight(25);
        tabitem.setRowMargin(10);
        tabitem.addMouseListener(new java.awt.event.MouseAdapter() {
            public void mouseClicked(java.awt.event.MouseEvent evt) {
                tabitemMouseClicked(evt);
            }
        });
        tabitem.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                tabitemKeyReleased(evt);
            }
        });
        jScrollPane1.setViewportView(tabitem);

        btinserir.setBackground(new java.awt.Color(204, 204, 204));
        btinserir.setText("Transportar");
        btinserir.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btinserirActionPerformed(evt);
            }
        });

        btnovo.setText("Cadastrar");
        btnovo.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btnovoActionPerformed(evt);
            }
        });

        opcao.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                opcaoActionPerformed(evt);
            }
        });

        BtInserir.setText("Ins. Campo");
        BtInserir.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtInserirActionPerformed(evt);
            }
        });

        BtExcluir.setBackground(new java.awt.Color(204, 204, 204));
        BtExcluir.setText("Excluir");
        BtExcluir.setEnabled(false);
        BtExcluir.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                BtExcluirActionPerformed(evt);
            }
        });

        EdBusca.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdBuscaKeyReleased(evt);
            }
        });

        EdItem.setFont(new java.awt.Font("Arial", 0, 16)); // NOI18N
        EdItem.addKeyListener(new java.awt.event.KeyAdapter() {
            public void keyPressed(java.awt.event.KeyEvent evt) {
                EdItemKeyPressed(evt);
            }
            public void keyReleased(java.awt.event.KeyEvent evt) {
                EdItemKeyReleased(evt);
            }
        });
        jScrollPane3.setViewportView(EdItem);

        btdiretorio1.setBackground(new java.awt.Color(204, 204, 204));
        btdiretorio1.setText("Diretório");
        btdiretorio1.setMaximumSize(new java.awt.Dimension(85, 22));
        btdiretorio1.setMinimumSize(new java.awt.Dimension(85, 22));
        btdiretorio1.setName(""); // NOI18N
        btdiretorio1.setPreferredSize(new java.awt.Dimension(85, 22));
        btdiretorio1.addActionListener(new java.awt.event.ActionListener() {
            public void actionPerformed(java.awt.event.ActionEvent evt) {
                btdiretorio1ActionPerformed(evt);
            }
        });

        javax.swing.GroupLayout layout = new javax.swing.GroupLayout(getContentPane());
        getContentPane().setLayout(layout);
        layout.setHorizontalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(layout.createSequentialGroup()
                .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(layout.createSequentialGroup()
                        .addGap(7, 7, 7)
                        .addComponent(jScrollPane1, javax.swing.GroupLayout.DEFAULT_SIZE, 1002, Short.MAX_VALUE))
                    .addGroup(javax.swing.GroupLayout.Alignment.TRAILING, layout.createSequentialGroup()
                        .addContainerGap()
                        .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(opcao, 0, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                            .addGroup(layout.createSequentialGroup()
                                .addComponent(btnovo, javax.swing.GroupLayout.PREFERRED_SIZE, 110, javax.swing.GroupLayout.PREFERRED_SIZE)
                                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                                .addComponent(EdBusca))
                            .addComponent(jScrollPane3))
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                            .addComponent(jLabel1)
                            .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.TRAILING, false)
                                .addComponent(BtInserir, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                                .addComponent(btinserir, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                                .addComponent(BtExcluir, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                                .addComponent(btdiretorio1, javax.swing.GroupLayout.Alignment.LEADING, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)))))
                .addContainerGap())
        );
        layout.setVerticalGroup(
            layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
            .addGroup(layout.createSequentialGroup()
                .addGap(7, 7, 7)
                .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(layout.createSequentialGroup()
                        .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.BASELINE)
                            .addComponent(btnovo)
                            .addComponent(EdBusca, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE))
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(jScrollPane3, javax.swing.GroupLayout.PREFERRED_SIZE, 208, javax.swing.GroupLayout.PREFERRED_SIZE))
                    .addGroup(layout.createSequentialGroup()
                        .addComponent(btinserir)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(BtExcluir)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                        .addComponent(btdiretorio1, javax.swing.GroupLayout.PREFERRED_SIZE, javax.swing.GroupLayout.DEFAULT_SIZE, javax.swing.GroupLayout.PREFERRED_SIZE)))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addGroup(layout.createParallelGroup(javax.swing.GroupLayout.Alignment.LEADING)
                    .addGroup(layout.createSequentialGroup()
                        .addComponent(BtInserir)
                        .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED, javax.swing.GroupLayout.DEFAULT_SIZE, Short.MAX_VALUE)
                        .addComponent(jLabel1))
                    .addGroup(layout.createSequentialGroup()
                        .addComponent(opcao, javax.swing.GroupLayout.PREFERRED_SIZE, 32, javax.swing.GroupLayout.PREFERRED_SIZE)
                        .addGap(0, 0, Short.MAX_VALUE)))
                .addPreferredGap(javax.swing.LayoutStyle.ComponentPlacement.RELATED)
                .addComponent(jScrollPane1, javax.swing.GroupLayout.PREFERRED_SIZE, 222, javax.swing.GroupLayout.PREFERRED_SIZE)
                .addContainerGap())
        );

        pack();
    }// </editor-fold>//GEN-END:initComponents

  private void btinserirActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btinserirActionPerformed
      try {
          while (EdItem.getText().indexOf("<") > -1) {
              EdItem.setText(funcao.mudar(EdItem.getText(), false));
          }
          //TelaInicial.setTextoitem(TelaInicial.getTextoitem() + "\n" + EdItem.getText());
          TelaInicial.setTextoitem(TelaInicial.getTextoitem() + EdItem.getText());
          dispose();
      } catch (ParseException ex) {
          Logger.getLogger(FModItem.class.getName()).log(Level.SEVERE, null, ex);
      }

  }//GEN-LAST:event_btinserirActionPerformed

  private void tabitemMouseClicked(java.awt.event.MouseEvent evt) {//GEN-FIRST:event_tabitemMouseClicked
      EdItem.setText(tabitem.getValueAt(tabitem.getSelectedRow(), 0).toString());
      FModelo.setTexto(EdItem.getText());
      setOrdem((int) tabitem.getValueAt(tabitem.getSelectedRow(), 1));
      btnovo.setText("Alterar");
      BtExcluir.setEnabled(true);
      coditem = tabitem.getValueAt(tabitem.getSelectedRow(), 1).toString();
      jLabel1.setText(EdItem.getText().length() + " / 2000");
      String texto = EdItem.getText();
      String textoalt = tabitem.getValueAt(tabitem.getSelectedRow(), 0).toString();
      if (evt.getClickCount() == 2) {
          try {
              while (EdItem.getText().indexOf("<") > -1) {
                  EdItem.setText(funcao.mudar(EdItem.getText(), false));
              }
              //TelaInicial.setTextoitem(TelaInicial.getTextoitem() + "\n" + EdItem.getText());
              TelaInicial.setTextoitem(TelaInicial.getTextoitem() + EdItem.getText());
              dispose();
          } catch (ParseException ex) {
              Logger.getLogger(FModItem.class.getName()).log(Level.SEVERE, null, ex);
          }
      }
      String[] s = EdBusca.getText().split(" ");
      if (!textoalt.equals("")) {
          negrito();
      }
  }//GEN-LAST:event_tabitemMouseClicked

    private void BtInserirActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtInserirActionPerformed
        int posi = EdItem.getSelectionStart();
        int position = EdItem.getCaretPosition();
        String txt = EdItem.getText();
        //int pos = edPergunta.getSelectionStart();
        setTexto(txt.substring(0, posi) + "<" + matriz[opcao.getSelectedIndex()][1] + "> " + txt.substring(posi, txt.length()));
        EdItem.setText(getTexto());
        EdItem.requestFocus();
        EdItem.setCaretPosition(position + matriz[opcao.getSelectedIndex()][1].length() + 3);

    }//GEN-LAST:event_BtInserirActionPerformed
    /**/
    private void btnovoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btnovoActionPerformed
        String texto = EdItem.getText().replaceAll("\'", "´").replaceAll("\"", "´´");
        ModItemDAO idao = new ModItemDAO();
        model.bean.ModItem tip = new model.bean.ModItem();
        tip.setOrdem(getOrdem());
        tip.setCodtipo(TelaInicial.getCtipo());
        tip.setCoditem(TelaInicial.getCitem());
        tip.setTexto(texto);
        if (btnovo.getText().equals("Cadastrar")) {
            try {
                tip.setOrdem(idao.getQuantitem());
            } catch (SQLException ex) {
                Logger.getLogger(FModItem.class.getName()).log(Level.SEVERE, null, ex);
            }
            idao.gravar(tip);
        } else {
            idao.atualizar(tip);
            btnovo.setText("Cadastrar");
        }

        lertabela();

        /*    ModItemDAO idao = new ModItemDAO();
    model.bean.ModItem tip = new model.bean.ModItem();
    
    lertabela();*/
    }//GEN-LAST:event_btnovoActionPerformed

    private void opcaoActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_opcaoActionPerformed
        // TODO add your handling code here:
    }//GEN-LAST:event_opcaoActionPerformed

    private void BtExcluirActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_BtExcluirActionPerformed
        if (!coditem.equals("")) {
            ModItemDAO itdao = new ModItemDAO();
            itdao.deleteitem(coditem);
            coditem = "";
            BtExcluir.setEnabled(false);
            lertabela();
        }        // TODO add your handling code here:

    }//GEN-LAST:event_BtExcluirActionPerformed

    private void EdBuscaKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdBuscaKeyReleased
        setTexto(EdBusca.getText());
        String textoalt = "";

        if (evt.getKeyCode() == KeyEvent.VK_F2 /*& f2*/) {
            //f2 = false;
            funcao.mostrarerro("tecla f2");
            BuscaItem dialog1 = new BuscaItem(new javax.swing.JFrame(), true);
            dialog1.setTitle(TelaInicial.textoradio);
            dialog1.setVisible(true);
            EdItem.setText(BuscaItem.textoitem);
        } else {
            if (EdBusca.getText().length() > 0) {
                String[] s = EdBusca.getText().split(" ");
                String texto = "";

                for (int i = 0; i <= s.length - 1; i++) {
                    if (i == 0) {
                        texto = "and upper(textmod) like upper(\'%" + s[i] + "%\')";
                    } else {
                        texto = texto + " and upper(textmod) like upper(\'%" + s[i] + "%\')";
                    }
                }

                EdItem.setText("");
                DefaultTableModel modelo = (DefaultTableModel) tabitem.getModel();
                modelo.setNumRows(0);
                ModItemDAO dao = new ModItemDAO();
                for (ModItem d : dao.lerdados2(TelaInicial.getCtipo(), TelaInicial.getCitem(), texto)) {
                    modelo.addRow(new Object[]{
                        d.getTexto(),
                        d.getOrdem()
                    });
                    textoalt = tabitem.getValueAt(0, 0).toString();
                }
                if (!textoalt.equals("")) {
                    negrito();
                }

            }
        }
    }//GEN-LAST:event_EdBuscaKeyReleased

    private void EdItemKeyPressed(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdItemKeyPressed
//        if (evt.getKeyCode() == 113) {
//            f2 = true;
//        }


    }//GEN-LAST:event_EdItemKeyPressed

    private void EdItemKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_EdItemKeyReleased
        setTexto(EdBusca.getText());
        if (evt.getKeyCode() == KeyEvent.VK_F2) {

            funcao.mostrarerro("tecla f2");
            BuscaItem dialog1 = new BuscaItem(new javax.swing.JFrame(), true);
            dialog1.setTitle(TelaInicial.textoradio);
            dialog1.setVisible(true);
            EdItem.setText(BuscaItem.textoitem);
        }
        jLabel1.setText(EdItem.getText().length() + " / 2000");
    }//GEN-LAST:event_EdItemKeyReleased

    private void tabitemKeyReleased(java.awt.event.KeyEvent evt) {//GEN-FIRST:event_tabitemKeyReleased
        EdItem.setText(tabitem.getValueAt(tabitem.getSelectedRow(), 0).toString());
        String textoalt = tabitem.getValueAt(tabitem.getSelectedRow(), 0).toString();
        String[] s = EdBusca.getText().split(" ");
        if (!textoalt.equals("")) {
            negrito();
        }
    }//GEN-LAST:event_tabitemKeyReleased

    private void btdiretorio1ActionPerformed(java.awt.event.ActionEvent evt) {//GEN-FIRST:event_btdiretorio1ActionPerformed
        System.out.println("diretorio - " + diretorio.toString());
        if (!diretorio.exists()) {
            diretorio.mkdirs();//
        }
        try {
            Runtime.getRuntime().exec("explorer " + diretorio);
        } catch (java.io.IOException ex) {
            JOptionPane.showMessageDialog(null, ex);
        }
    }//GEN-LAST:event_btdiretorio1ActionPerformed

    private void inicio() {
        String palavra;
        //edPergunta.setText(getTexto());
        for (int i = 0; i < matriz.length; i++) {
            palavra = matriz[i][0];
            opcao.addItem(palavra);
        }
        jLabel1.setText(EdItem.getText().length() + " / 2000");
    }

    public void lertabela() {
        EdItem.setText("");
        DefaultTableModel modelo = (DefaultTableModel) tabitem.getModel();
        modelo.setNumRows(0);
        ModItemDAO dao = new ModItemDAO();
        for (ModItem d : dao.lerdados(TelaInicial.getCtipo(), TelaInicial.getCitem())) {
            modelo.addRow(new Object[]{
                d.getTexto(),
                d.getOrdem()
            });
            if (EdItem.getText().length() < 3) {
                EdItem.setText(d.getTexto());
            }
        }
        EdBusca.requestFocus();
    }

    public void negrito() {
        String textoalt = "";
        if (tabitem.getSelectedRow() < 0) {
            textoalt = tabitem.getValueAt(0, 0).toString();
        } else {
            textoalt = tabitem.getValueAt(tabitem.getSelectedRow(), 0).toString();
        }

        List<Item> busca = new ArrayList<>();
        String[] s = EdBusca.getText().split(" ");

        for (int i = 0; i < s.length; i++) {
            Item busc = new Item(i, "");
            busc.codigo = textoalt.toUpperCase().indexOf(s[i].toUpperCase());
            busc.texto = s[i];
            busca.add(busc);
            System.out.println("ordem - " + busca.get(i).codigo + " - " + busca.get(i).texto);
        }
        busca.sort(Comparator.comparingInt(Item::getCodigo));
       
        SimpleAttributeSet textonormal = new SimpleAttributeSet();
        SimpleAttributeSet textonegrito = new SimpleAttributeSet();
        StyleConstants.setBold(textonegrito, true);
        StyledDocument text2 = EdItem.getStyledDocument();
        EdItem.setText("");
        int p1 = textoalt.toUpperCase().indexOf(s[0].toUpperCase());
        try {
            if (s.length == 1) {
                text2.insertString(text2.getLength(), textoalt.substring(0, p1), textonormal);
                text2.insertString(text2.getLength(), s[0], textonegrito);
                text2.insertString(text2.getLength(), textoalt.substring(p1 + s[0].length()), textonormal);
            } else {
                int pos1 = 0;
                int pos2 = 0;
                int pos3 = 0;

                for (int i = 0; i < s.length - 1; i++) {
                    pos3 = i;
                    try {
                        pos2 = busca.get(pos3).codigo + busca.get(pos3).texto.length();
                        text2.insertString(text2.getLength(), textoalt.substring(pos1, busca.get(pos3).codigo), textonormal);
                        text2.insertString(text2.getLength(), textoalt.substring(busca.get(pos3).codigo, busca.get(pos3).codigo + busca.get(pos3).texto.length()), textonegrito);
                        text2.insertString(text2.getLength(), textoalt.substring(pos2, busca.get(pos3 + 1).codigo), textonormal);
                        pos1 = busca.get(pos3 + 1).codigo;
                    } catch (Exception e) {
                        EdItem.setText(textoalt);
                    }
                }
                text2.insertString(text2.getLength(), textoalt.substring(busca.get(pos3+1).codigo, busca.get(pos3+1).codigo + busca.get(pos3+1).texto.length()), textonegrito);
                text2.insertString(text2.getLength(), textoalt.substring(busca.get(pos3 + 1).codigo + busca.get(pos3 + 1).texto.length()), textonormal);

            }
        } catch (BadLocationException ex) {
            Logger.getLogger(FModItem.class.getName()).log(Level.SEVERE, null, ex);
        }
    }

    public static void main(String args[]) {
        /* Set the Nimbus look and feel */
        //<editor-fold defaultstate="collapsed" desc=" Look and feel setting code (optional) ">
        /* If Nimbus (introduced in Java SE 6) is not available, stay with the default look and feel.
 * For details see http://download.oracle.com/javase/tutorial/uiswing/lookandfeel/plaf.html 
         */
        try {
            for (javax.swing.UIManager.LookAndFeelInfo info : javax.swing.UIManager.getInstalledLookAndFeels()) {
                if ("Nimbus".equals(info.getName())) {
                    javax.swing.UIManager.setLookAndFeel(info.getClassName());
                    break;
                }
            }
        } catch (ClassNotFoundException ex) {
            java.util.logging.Logger.getLogger(ModItem.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (InstantiationException ex) {
            java.util.logging.Logger.getLogger(ModItem.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (IllegalAccessException ex) {
            java.util.logging.Logger.getLogger(ModItem.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        } catch (javax.swing.UnsupportedLookAndFeelException ex) {
            java.util.logging.Logger.getLogger(ModItem.class.getName()).log(java.util.logging.Level.SEVERE, null, ex);
        }
        //</editor-fold>

        /* Create and display the dialog */
        java.awt.EventQueue.invokeLater(new Runnable() {
            public void run() {
                FModItem dialog = new FModItem(new javax.swing.JFrame(), true);
                dialog.addWindowListener(new java.awt.event.WindowAdapter() {
                    @Override
                    public void windowClosing(java.awt.event.WindowEvent e) {
                        System.exit(0);
                    }
                });
                dialog.setVisible(true);
            }
        });
    }

    // Variables declaration - do not modify//GEN-BEGIN:variables
    private javax.swing.JButton BtExcluir;
    private javax.swing.JButton BtInserir;
    private javax.swing.JTextField EdBusca;
    private javax.swing.JTextPane EdItem;
    private javax.swing.JButton btdiretorio1;
    private javax.swing.JButton btinserir;
    private javax.swing.JButton btnovo;
    private javax.swing.JLabel jLabel1;
    private javax.swing.JScrollPane jScrollPane1;
    private javax.swing.JScrollPane jScrollPane3;
    private javax.swing.JComboBox<String> opcao;
    private javax.swing.JTable tabitem;
    // End of variables declaration//GEN-END:variables
}
